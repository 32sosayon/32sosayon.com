import contextlib, os, pathlib, shutil, stat, struct, subprocess, tempfile, zlib

MIB = 1024**2
MAX_IMAGE, MAX_MESH = 8*MIB, 48*MIB

def check_image(data, mime, consent):
    if consent is not True:
        raise ValueError("consent_required")
    if type(data) is not bytes or not 33 <= len(data) <= MAX_IMAGE:
        raise ValueError("image_size")
    if mime != "image/png" or data[:16] != b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR":
        raise ValueError("only_png")
    if zlib.crc32(data[12:29]) != int.from_bytes(data[29:33], "big"):
        raise ValueError("png_header")
    w,h,depth,color,comp,filt,inter = struct.unpack(">IIBBBBB", data[16:29])
    if not (64<=w<=2048 and 64<=h<=2048 and w*h<=4_000_000 and
            (depth,color,comp,filt,inter)==(8,2,0,0,0)):
        raise ValueError("png_rgb_dimensions")

def argv(root, env, weights, job, fmt):
    if fmt not in ("glb","obj"):
        raise ValueError("format")
    return ["/usr/bin/bwrap","--unshare-all","--die-with-parent","--new-session",
        "--clearenv","--ro-bind","/usr","/usr",
        "--symlink","usr/lib","/lib","--symlink","usr/lib64","/lib64",
        "--proc","/proc","--dev","/dev","--size",str(96*MIB),"--tmpfs","/tmp",
        "--ro-bind",str(root),"/app","--ro-bind",str(env),"/venv",
        "--ro-bind",str(weights),"/weights",
        "--ro-bind",str(job/"input.png"),"/input.png",
        "--bind",str(job/"out"),"/out","--chdir","/app",
        "--setenv","HOME","/tmp","--setenv","PATH","/usr/bin",
        "--setenv","HF_HUB_OFFLINE","1","--setenv","TRANSFORMERS_OFFLINE","1",
        "--setenv","OMP_NUM_THREADS","2","--setenv","MKL_NUM_THREADS","2",
        "--setenv","OPENBLAS_NUM_THREADS","2","--setenv","PYTHONDONTWRITEBYTECODE","1",
        "/usr/bin/prlimit","--cpu=150:152","--as=5368709120",
        "--fsize=50331648","--nofile=96","--",
        "/venv/bin/python","/app/run.py","/input.png","--device","cpu",
        "--pretrained-model-name-or-path","/weights","--no-remove-bg",
        "--chunk-size","2048","--mc-resolution","128",
        "--output-dir","/out","--model-save-format",fmt]

def preflight(root, env, weights, temp_base):
    if os.name!="posix" or not all(os.path.isfile(x) for x in ("/usr/bin/bwrap","/usr/bin/prlimit")):
        raise RuntimeError("linux_sandbox_required")
    mem=next(int(x.split()[1]) for x in pathlib.Path("/proc/meminfo").read_text().splitlines()
             if x.startswith("MemAvailable:"))
    if mem<6*1024**2 or shutil.disk_usage(temp_base).free<512*MIB:
        raise RuntimeError("insufficient_resources")
    if not all(p.is_file() and not p.is_symlink() for p in
               (root/"run.py",weights/"model.ckpt",weights/"config.yaml")) or not (env/"bin/python").exists():
        raise RuntimeError("trusted_local_runtime_and_weights_required")

def check_mesh(path, fmt):
    if path.parent.is_symlink() or path.is_symlink():
        raise RuntimeError("unsafe_output")
    s=path.stat()
    if not stat.S_ISREG(s.st_mode) or not 1 <= s.st_size <= MAX_MESH:
        raise RuntimeError("invalid_output_size")
    with path.open("rb") as f:
        if fmt=="glb":
            h=f.read(20)
            if len(h)!=20 or h[:4]!=b"glTF":
                raise RuntimeError("invalid_glb")
            version,total,chunk,tag=struct.unpack("<III4s",h[4:])
            if version!=2 or total!=s.st_size or not 4<=chunk<=total-20 or chunk%4 or tag!=b"JSON":
                raise RuntimeError("invalid_glb")
        else:
            has_v=has_f=False
            for line in f:
                if len(line)>8192 or line.startswith((b"mtllib ",b"call ",b"csh ")):
                    raise RuntimeError("invalid_obj")
                has_v |= line.startswith(b"v ")
                has_f |= line.startswith(b"f ")
            if not (has_v and has_f):
                raise RuntimeError("invalid_obj")

class OfflineCad:
    # Only trusted deployment config; never expose paths or runner as request parameters.
    def __init__(self, checkout, venv, weights, temp_base, run=subprocess.run, ready=preflight):
        self.checkout,self.venv,self.weights,self.temp_base=map(lambda p:pathlib.Path(p).resolve(),(checkout,venv,weights,temp_base))
        self.run,self.ready=run,ready

    @contextlib.contextmanager
    def generate(self, data, mime, *, consent=False, fmt="glb"):
        check_image(data,mime,consent)
        if fmt not in ("glb","obj"):
            raise ValueError("format")
        self.ready(self.checkout,self.venv,self.weights,self.temp_base)
        import fcntl
        # Lock directory must be private, stable and dedicated to this worker.
        fd=os.open(self.temp_base/"worker.lock",os.O_CREAT|os.O_NOFOLLOW|os.O_CLOEXEC|os.O_RDWR,0o600)
        try:
            try:
                fcntl.flock(fd,fcntl.LOCK_EX|fcntl.LOCK_NB)
            except BlockingIOError:
                raise RuntimeError("worker_busy") from None
            with tempfile.TemporaryDirectory(dir=self.temp_base,prefix="tripo32-") as tmp:
                p=pathlib.Path(tmp)
                (p/"input.png").write_bytes(data)
                (p/"out").mkdir(mode=0o700)
                try:
                    r=self.run(argv(self.checkout,self.venv,self.weights,p,fmt),
                        timeout=180,check=False,stdin=subprocess.DEVNULL,
                        stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,env={})
                except subprocess.TimeoutExpired:
                    raise RuntimeError("inference_timeout") from None
                if r.returncode:
                    raise RuntimeError("sandbox_or_inference_failed")
                mesh=p/"out"/"0"/("mesh."+fmt)
                try:
                    check_mesh(mesh,fmt)
                except OSError:
                    raise RuntimeError("mesh_missing") from None
                yield mesh # Validate with Motor32 before exposing; disappears on exit.
        finally:
            os.close(fd)

#!/usr/bin/env python3
"""Read-only tracked-file security triage. No network, no credentials printed.
Heuristics only; run on an explicitly authorized local Git checkout.
"""
import argparse,json,os,pathlib,re,subprocess
LIMIT=4*1024*1024
TEXT_EXT={'.js','.mjs','.cjs','.ts','.html','.htm','.css','.json','.yml','.yaml','.py','.php','.sh','.xml','.svg','.md','.txt','.toml','.ini','.cfg','.conf','.env'}
RULES={
 'github-token-shaped':rb'\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{40,})\b',
 'private-key-header':rb'-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----',
 'openai-key-shaped':rb'\bsk-(?:proj-)?[A-Za-z0-9_-]{24,}\b',
 'aws-access-id-shaped':rb'\b(?:AKIA|ASIA)[A-Z0-9]{16}\b',
 'google-key-shaped':rb'\bAIza[A-Za-z0-9_-]{35}\b',
 'stripe-secret-shaped':rb'\b(?:sk_live_|rk_live_)[A-Za-z0-9]{16,}\b',
 'jwt-shaped':rb'\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{12,}\b',
 'url-userinfo':rb'https?://[^/\s"\'<>:@]+:[^/\s"\'<>@]+@',
}
def file_findings(path,data):
    hits=[]
    for name,rx in RULES.items():
        ms=list(re.finditer(rx,data))
        if ms:hits.append({'path':path,'type':name,'count':len(ms),'lines':[data.count(b'\n',0,m.start())+1 for m in ms[:20]],'state':'pattern only; verify without logging value'})
    if pathlib.PurePosixPath(path).name.startswith('.env'):
        hits.append({'path':path,'type':'tracked-env-file','state':'review; example files may be legitimate'})
    if path.startswith('.github/workflows/') and path.endswith(('.yml','.yaml')):
        for i,raw in enumerate(data.decode('utf-8','replace').splitlines(),1):
            line=raw.strip()
            if not line or line.startswith('#'):continue
            def flag(k):hits.append({'path':path,'type':k,'line':i,'state':'review context; not proof of vulnerability'})
            if re.match(r'^(?:-\s*)?[\'"]?pull_request_target[\'"]?\s*(?::|$)',line) or re.match(r'^[\'"]?on[\'"]?\s*:\s*(?:\[.*\bpull_request_target\b|pull_request_target\b)',line):flag('privileged-pull-request-trigger')
            if re.match(r'^permissions\s*:\s*[\'"]?write-all\b',line):flag('write-all-permissions')
            if re.match(r'^(?:actions|contents|deployments|id-token|issues|packages|pages|pull-requests|security-events|statuses)\s*:\s*[\'"]?write\b',line):flag('write-permission-review')
            if re.match(r'^secrets\s*:\s*inherit\b',line):flag('secrets-inherit-review')
            m=re.match(r'^(?:-\s*)?uses\s*:\s*[\'"]?([^\s\'"#]+)',line)
            if m:
                ref=m[1]
                if not ref.startswith(('./','docker://')) and '@' in ref and not re.fullmatch(r'[0-9a-fA-F]{40}',ref.rsplit('@',1)[-1]):flag('mutable-action-reference')
                if ref.startswith('docker://') and not re.search(r'@sha256:[0-9a-fA-F]{64}$',ref):flag('mutable-container-reference')
    return hits
def selftest():
    f='.github/workflows/a.yml';test=b'on: [pull_request_target]\npermissions: write-all\ncontents: write\n- uses: actions/checkout@v4\n- uses: actions/checkout@'+(b'a'*40)+b'\nsecrets: inherit\n# permissions: write-all\n'
    kinds=[x['type'] for x in file_findings(f,test)]
    assert kinds==['privileged-pull-request-trigger','write-all-permissions','write-permission-review','mutable-action-reference','secrets-inherit-review'],kinds
    fake=b'ghp_'+b'F'*36
    r=file_findings('fixture.js',b'const demo="'+fake+b'";\n')
    assert len(r)==1 and r[0]['type']=='github-token-shaped' and r[0]['lines']==[1]
    assert fake.decode() not in json.dumps(r)
    assert not file_findings('fixture.js',b'const token=process.env.TOKEN;')
    assert file_findings('.env.example',b'TOKEN=')[0]['type']=='tracked-env-file'
    print('PASS workflow triggers, permissions, immutable action, inherit, comments, synthetic token redaction and env path')
def scan(root):
    root=root.resolve(strict=True)
    env=dict(os.environ,GIT_OPTIONAL_LOCKS='0')
    def git(*args):return subprocess.check_output(['git','-C',str(root),*args],env=env,stderr=subprocess.DEVNULL)
    if pathlib.Path(git('rev-parse','--show-toplevel').decode().strip()).resolve()!=root:raise ValueError('explicit checkout root required')
    entries=git('ls-files','-z').split(b'\0')
    result={'commit':git('rev-parse','HEAD').decode().strip(),'tracked_candidates':0,'scanned_text':0,'skipped_large':0,'skipped_missing_or_symlink':0,'findings':[],'scope':'tracked working-tree text only; no history, network, binary, account settings or secret values'}
    for raw in entries:
        if not raw:continue
        name=os.fsdecode(raw);rel=pathlib.PurePosixPath(name)
        if rel.is_absolute() or '..' in rel.parts or '.git' in rel.parts:continue
        p=root/rel
        if p.suffix.lower() not in TEXT_EXT and not(p.name.startswith('.env') or p.name in ('_headers','.htaccess','Dockerfile')):continue
        result['tracked_candidates']+=1
        # Skip symlinks including ancestor directories, never follow outside checkout.
        if any((root.joinpath(*rel.parts[:i])).is_symlink() for i in range(1,len(rel.parts)+1)) or not p.is_file():
            result['skipped_missing_or_symlink']+=1;continue
        if p.stat().st_size>LIMIT:result['skipped_large']+=1;continue
        with p.open('rb') as f:data=f.read(LIMIT+1)
        if len(data)>LIMIT:result['skipped_large']+=1;continue
        if b'\0' in data[:1024]:continue
        result['scanned_text']+=1;result['findings'].extend(file_findings(rel.as_posix(),data))
    print(json.dumps(result,ensure_ascii=True,indent=2))
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--root',type=pathlib.Path);ap.add_argument('--self-test',action='store_true');a=ap.parse_args()
    if a.self_test:selftest()
    elif a.root is not None:scan(a.root)
    else:ap.error('use --root or --self-test')

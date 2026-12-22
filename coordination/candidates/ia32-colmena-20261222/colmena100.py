"""Colmena declarativa. Reserva trabajo; no crea procesos ni llama proveedores."""
from dataclasses import dataclass
from hashlib import sha256
import json
import re

AREAS={
 'qa':'humo regresion propiedades fixtures determinismo errores integridad accesibilidad interfaz evidencia',
 'geometria':'triangular normales discontinuidades huecos densidad topologia colores coordenadas materiales lod',
 'arte':'composicion paleta contraste silueta atlas miniaturas iluminacion tipografia continuidad referencias',
 'audio':'niveles clipping ruido bucle canales duracion sincro espacial subtitulos mezcla',
 'controles':'teclado mando gestos tactil foco sensibilidad reasignacion camara colision respuesta',
 'rendimiento':'cpu memoria tiempo_inicio tasa cuadros texturas descarga lotes presupuesto redibujado',
 'web_artistas':'enlaces rutas metadatos portada movil formularios semantica navegacion cache vista_previa',
 'nube':'cuota sin_costo aislamiento artefactos recuperacion copia_nube idempotencia vencimiento latencia_nube registro',
 'ia_local':'enrutamiento abstencion contexto redaccion cotejo_modelos memoria_modelo latencia_modelo evaluacion seguridad_modelo escalado',
 'port_export':'unity jasper lua bun rust gltf obj nombres dependencias reproducibilidad',
}
PROFILES={f'{area}.{role}':(area,role) for area,roles in AREAS.items() for role in roles.split()}
YES,NO,UNKNOWN='si','no','sin_datos'
IDS=re.compile(r'[a-z][a-z0-9_-]{0,63}')
HEX=re.compile(r'[0-9a-f]{64}')

@dataclass(frozen=True)
class Task:
    id:str
    revision:str
    input_hash:str
    area:str
    capability:str
    dependency:tuple=()
    tier:str='local'
    permission:str=UNKNOWN
    evidence:str=UNKNOWN
    resource:str=''
    provider:str=''
    target:str='artistas'
    free:str=UNKNOWN
    @property
    def key(self):
        # Identidad de trabajo, no del nombre o intento.
        return sha256(json.dumps([self.target,self.area,self.capability,self.revision,self.input_hash],
                         separators=(',',':')).encode()).hexdigest()
    @property
    def profile(self): return f'{self.area}.{self.capability}'

def jet(*states):
    if any(x not in (YES,NO,UNKNOWN) for x in states):return UNKNOWN
    return NO if NO in states else UNKNOWN if UNKNOWN in states else YES

def schedule(tasks,*,local=UNKNOWN,cloud=UNKNOWN,completed=None,running=(),high_load=UNKNOWN):
    completed={} if completed is None else completed
    running=tuple(running)
    slots={'local':1,'cloud':2}; seen=set(completed); resources=set(); providers=set()
    assignments=[]; held=[]
    for x in running:
        seen.add(x.key)
        if x.tier in slots: slots[x.tier]-=1
        if x.resource: resources.add(x.resource)
        if x.provider: providers.add(x.provider)
    finished={k for k,v in completed.items() if isinstance(v,dict) and
              v.get('aprobado') is True and isinstance(v.get('evidencia_sha256'),str) and
              HEX.fullmatch(v['evidencia_sha256'])}
    for x in sorted(tasks,key=lambda t:(0 if t.target=='artistas' else 1,t.area,t.capability,t.id,t.key,t.resource,t.provider)):
        reasons=[]
        if (not IDS.fullmatch(x.id) or not HEX.fullmatch(x.revision) or not HEX.fullmatch(x.input_hash)
            or x.profile not in PROFILES or x.tier not in slots or x.target not in ('artistas','propio')
            or any(not isinstance(d,str) or not HEX.fullmatch(d) for d in x.dependency)):
            held.append({'id':x.id,'jet':NO,'motivos':['contrato inválido'],'alternativa':'corregir declaración'});continue
        duplicate=x.key in seen
        if duplicate: reasons.append('clave ya registrada')
        if x.permission!=YES: reasons.append('permiso sin verificar o denegado')
        if x.evidence!=YES: reasons.append('evidencia de entrada insuficiente')
        if x.free!=YES: reasons.append('sin garantía de costo cero')
        dep=YES if all(d in finished for d in x.dependency) else UNKNOWN
        if dep!=YES: reasons.append('dependencia pendiente de evidencia')
        budget=local if x.tier=='local' else cloud
        connectivity=jet(budget,{NO:YES,YES:NO}.get(high_load,UNKNOWN))
        if connectivity!=YES: reasons.append('capacidad, conexión o carga sin margen')
        if slots[x.tier]<=0: reasons.append('cupo ocupado')
        conflict=NO if x.resource in resources or (x.provider and x.provider in providers) else YES
        declared=YES if IDS.fullmatch(x.resource) and ((x.tier=='local' and not x.provider) or
                                           (x.tier=='cloud' and IDS.fullmatch(x.provider))) else UNKNOWN
        if jet(conflict,declared)!=YES:reasons.append('recurso en conflicto o proveedor no verificado')
        verdict=jet(x.permission,x.evidence,x.free,dep,connectivity,conflict,declared,
                    NO if duplicate or slots[x.tier]<=0 else YES)
        if verdict!=YES:
            held.append({'id':x.id,'clave':x.key,'jet':verdict,'motivos':reasons,
                         'alternativa':'revisar motivos antes de reservar; no se ejecutó'});continue
        slots[x.tier]-=1;seen.add(x.key);resources.add(x.resource)
        if x.provider:providers.add(x.provider)
        assignments.append({'id':x.id,'clave':x.key,'perfil':x.profile,'tier':x.tier,
                            'recurso':x.resource,'proveedor':x.provider,'jet':YES,
                            'estado':'reservado_no_ejecutado'})
    return {'perfiles':len(PROFILES),'reservas':assignments,'retenidos':held,'evidencia_previa':completed}

def demo():
    common=dict(revision='1'*64,input_hash='2'*64,permission=YES,evidence=YES,free=YES)
    tasks=[Task('artistas-qa',area='qa',capability='humo',resource='acer',**common),
           Task('costa-gltf',area='port_export',capability='gltf',tier='cloud',resource='escena-costa',provider='nube-uno',**common),
           Task('propio-web',area='web_artistas',capability='portada',resource='acer',target='propio',**common),
           Task('audio-bucle',area='audio',capability='bucle',tier='cloud',resource='audio',provider='nube-dos',**common)]
    return {'simulacion':True,**schedule(tasks,local=YES,cloud=YES,high_load=NO)}

if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('accion',choices=('demo','perfiles'))
    a=p.parse_args()
    print(json.dumps(demo() if a.accion=='demo' else PROFILES,ensure_ascii=False,indent=2))

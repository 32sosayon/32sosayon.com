"""Informe de compilación sin datos de visitantes. Ejecutar desde la raíz.
python tools/eventos-confluent32.py            # valida el paquete local
python tools/eventos-confluent32.py --enviar   # requiere confluent-kafka y configuración de servidor
"""
from pathlib import Path
import hashlib, json, os, sys

def estado():
    rutas = ['index.html','portal32.css','portal32.js','ia32.js','chat32.html',
             'sala32.js','juego/index.html','juego/encuentro32.html',
             'juego/encuentros32.mjs','media32/index.html','media32/canino.mp4',
             'media32/costa.webp','media32/gs27.webp','src/main.js','juego/sistema.js']
    hashes = {}
    for ruta in rutas:
        data=Path(ruta).read_bytes()
        if not data:
            raise ValueError(ruta)
        hashes[ruta]=hashlib.sha256(data).hexdigest()
    clave=hashlib.sha256(json.dumps(hashes,sort_keys=True).encode()).hexdigest()
    return dict(tipo='motor32.compilacion.v1',id=clave,archivos=hashes)

def enviar(evento):
    def dato(k):
        v=os.environ.get('CONFLUENT_'+k,'').strip()
        if not v: raise SystemExit('Falta CONFLUENT_'+k)
        return v
    topic=dato('TOPIC')
    conf={'bootstrap.servers':dato('BOOTSTRAP_SERVERS'),'security.protocol':'SASL_SSL',
          'sasl.mechanism':'PLAIN','sasl.username':dato('API_KEY'),'sasl.password':dato('API_SECRET'),
          'enable.idempotence':True,'message.timeout.ms':12000}
    from confluent_kafka import Producer
    producer=Producer(conf)
    entregas=[]
    producer.produce(topic,key=evento['id'],value=json.dumps(evento).encode(),
                     on_delivery=lambda error,msg: entregas.append(error is None))
    if producer.flush(15) or entregas!=[True]:
        raise SystemExit('Sin confirmación de entrega de Confluent')
    print('Entrega confirmada',evento['id'])

if __name__=='__main__':
    evento=estado()
    if sys.argv[1:]==['--enviar']: enviar(evento)
    elif len(sys.argv)==1: print(json.dumps(evento))
    else: raise SystemExit('Opción desconocida')

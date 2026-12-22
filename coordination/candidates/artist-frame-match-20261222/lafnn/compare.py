from pathlib import Path
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parent
first=Image.open(root.parent/'lafnn-espejo-calle-local/espejo-calle-nocturna.png').convert('RGB')
latest=Image.open(root/'interior-espejo-rgb.png').convert('RGB')
ref=Image.open(root.parent/'artist-reference-qa/lafnn509/6rE374t4N7A.jpg').convert('RGB')
assert ref.size==(480,360)
scene=Image.new('RGB',(480,360));scene.paste(latest.resize((480,270),Image.Resampling.LANCZOS),(0,45))
scene.save(root/'interior-espejo-letterbox.png')
board=Image.new('RGB',(1440,395),'#161a21');d=ImageDraw.Draw(board)
# Safe visual comparison: only the right facade crop, plus a clean outline of layout.
# Source central and left content is not embedded or reused in the 3D asset.
s=Image.new('RGB',(480,360),'#070609');g=ImageDraw.Draw(s)
g.rectangle((400,45,479,314),fill='#35161a')
s.paste(ref.crop((400,45,480,315)),(400,45))
edges=[(0,64),(24,45),(92,44),(170,52),(262,77),(315,105),(357,144),(377,186),(390,244),(383,283),(357,306),(273,315),(38,315),(0,287)]
g.line(edges,fill='#bf353d',width=3);g.text((31,280),'Contorno de referencia', fill='#ffbabe')
board.paste(s,(0,30))
old=Image.new('RGB',(480,360));old.paste(first.resize((480,270),Image.Resampling.LANCZOS),(0,45))
board.paste(old,(480,30));board.paste(scene,(960,30))
for x,label in [(9,'Referencia: contorno y recorte de fachada'),(489,'V1: vista exterior'),(969,'V2: desde el auto, reflejo por Cycles')]:
 d.text((x,9),label,fill='#ecf0f4')
board.save(root/'comparacion-encuadre.png')

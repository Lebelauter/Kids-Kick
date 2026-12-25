from PIL import Image;import os
s=Image.new('RGB',(1960,1960))
def put(n,x,y,w,h):
  f=f'shots/z-{n}.png'
  if os.path.exists(f): s.paste(Image.open(f).convert('RGB').resize((w,h)),(x,y))
for i,n in enumerate(['karte','k1','k2','kende','pkarte','p1','allein']): put(n,i%3*653,i//3*388,650,384)
for i,n in enumerate(['fkarte','f1','e1','e2','e3']): put(n,i%3*653,1164+i//3*303,650,300)
put('f2',1306,1467,250,485); s.save('shots/x.png')

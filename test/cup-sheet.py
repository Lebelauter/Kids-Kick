from PIL import Image;import os
s=Image.new('RGB',(1960,1370))
for i in range(8):
  f=f'shots/c-p{i}.png'
  if os.path.exists(f): s.paste(Image.open(f).convert('RGB').resize((241,478)),(i*245,0))
  f=f'shots/c-l{i}.png'
  if os.path.exists(f): s.paste(Image.open(f).convert('RGB').resize((486,224)),(i%4*490,484+i//4*228))
for k,(n,x) in enumerate([('p8',0),('l8',210)]):
  f=f'shots/c-{n}.png'
  if os.path.exists(f): im=Image.open(f).convert('RGB');im.thumbnail((900,410));s.paste(im,(x,945))
f='shots/c-l7.png'
if os.path.exists(f): im=Image.open(f).convert('RGB');s.paste(im,(1110,945))
s.save('shots/x.png')

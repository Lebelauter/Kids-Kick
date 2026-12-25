from PIL import Image;import os
s=Image.new('RGB',(1960,2060))
def put(n,x,y,w,h):
  f=f'shots/t-{n}.png'
  if os.path.exists(f): s.paste(Image.open(f).convert('RGB').resize((w,h)),(x,y))
for i,n in enumerate(['menu','p1','p2','p3','p4','p5','p6','p7','f1','s1']): put(n,i%6*326,i//6*632,323,627)
for i,n in enumerate(['l1','l2']): put(n,1304,632+i*305,650,300)
for i,n in enumerate(['k10','k11','k20','k21']): put(n,i%2*980,1268+i//2*395,976,390)
s.save('shots/x.png')

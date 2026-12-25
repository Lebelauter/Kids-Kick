from PIL import Image;import os
s=Image.new('RGB',(1960,1900))
def put(n,x,y,w,h):
  f=f'shots/e-{n}.png'
  if os.path.exists(f): s.paste(Image.open(f).convert('RGB').resize((w,h)),(x,y))
for i,n in enumerate(['p1','p2','p3','p4','p5','ende','menu','r1','r2','r3']): put(n,i%6*326,i//6*632,323,627)
for i,n in enumerate(['l1','l2','l3','l4','l5']): put(n,i%3*653,1268+i//3*303,650,300)
s.save('shots/x.png')

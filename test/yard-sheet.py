from PIL import Image;import os
s=Image.new('RGB',(1960,1430))
def put(n,x,y,w,h):
  f=f'shots/y-{n}.png'
  if os.path.exists(f): s.paste(Image.open(f).convert('RGB').resize((w,h)),(x,y))
for i,n in enumerate(['menu','p1','p2','p3','p0','park']): put(n,i*326,0,323,627)
for i,n in enumerate(['l1','net','rep1','rep2','wand','wandn']): put(n,i%3*653,632+i//3*303,650,300)
for i,n in enumerate(['netp','neu']): put(n,i*326,1240,95,185)
s.save('shots/x.png')

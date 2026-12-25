from PIL import Image;import os
s=Image.new('RGB',(1960,1240))
def put(n,x,y,w,h):
  f=f'shots/r-{n}.png'
  if os.path.exists(f): s.paste(Image.open(f).convert('RGB').resize((w,h)),(x,y))
for i,n in enumerate(['p1','p3','h1','h2','h3','trocken']): put(n,i*326,0,323,627)
for i,n in enumerate(['l1','net','rep','nah']): put(n,i%2*653,632+i//2*303,650,300)
put('menu',1310,632,310,602)
s.save('shots/x.png')
b=Image.new('RGB',(1660,800))
for i,n in enumerate(['p1','p3','h1','h2']): b.paste(Image.open(f'shots/r-{n}.png').convert('RGB').resize((412,800)),(i*415,0))
b.save('shots/x2.png')

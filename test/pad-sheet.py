from PIL import Image;import os
s=Image.new('RGB',(1960,1480))
for i,n in enumerate(['tvmenu','tvduo','tvspiel','tvpause','team','menu','spiel','pause']):
  f=f'shots/q-{n}.png'
  if os.path.exists(f): s.paste(Image.open(f).convert('RGB').resize((976,549) if i<4 else (650,366)),((i%2*980,i//2*553) if i<4 else ((i-4)%3*653,1110)))
s.save('shots/x.png')

from PIL import Image
s=Image.new('RGB',(1810,1010))
for r,k in enumerate(['step','tunnel','lob']):
  for i in range(5): s.paste(Image.open(f'shots/k-{k}{i}.png').convert('RGB').resize((300,333)),(i*303,r*336))
s.paste(Image.open('shots/k-hud.png').convert('RGB').crop((150,480,412,800)),(1530,0)); s.save('shots/x.png')

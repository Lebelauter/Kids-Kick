from PIL import Image
s=Image.new('RGB',(1900,1010));x=0
for n in ['h-320','h-393','g-393','e-393']:
  i=Image.open(f'shots/{n}.png').convert('RGB');i=i.resize((int(i.width*620/i.height),620));s.paste(i,(x,0));x+=i.width+4
s.paste(Image.open('shots/h-360.png').convert('RGB').resize((349,620)),(x,0))
for k,n in enumerate(['h-568','g-667','e-667']): s.paste(Image.open(f'shots/{n}.png').convert('RGB').resize((630,354)),(k*634,626))
s.save('shots/x.png')

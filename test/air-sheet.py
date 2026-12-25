from PIL import Image;import glob
a=sorted(glob.glob('shots/a-*.png'))
if a:
  s=Image.new('RGB',(1500,1200));[s.paste(Image.open(f),((i%5)*300,i//5*400)) for i,f in enumerate(a)];s.save('shots/x-a.png')
if len(glob.glob('shots/r-*.png'))==6:
  s=Image.new('RGB',(1684,1190));[s.paste(Image.open(f'shots/r-p{i+1}.png'),(i*416,0)) for i in range(3)];[s.paste(Image.open(f'shots/r-l{i+1}.png').resize((840,388)),(i*844,802)) for i in range(2)];s.save('shots/x-r.png')

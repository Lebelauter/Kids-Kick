from PIL import Image;import glob
for k,c in (('p',6),('l',2),('k',3)):
  f=sorted(glob.glob('shots/'+k+'-*.png'));im=[Image.open(x) for x in f]
  if not im: continue
  if k=='k': im=[i.crop((200,0,644,390)) for i in im]
  w,h=im[0].size;s=Image.new('RGB',(w*c,h*-(-len(im)//c)));[s.paste(i,((n%c)*w,(n//c)*h)) for n,i in enumerate(im)];s.save('shots/sheet_'+k+'.png')

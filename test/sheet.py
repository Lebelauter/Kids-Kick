from PIL import Image;import glob
for k,c in (('p',5),('l',2)):
  im=[Image.open(x) for x in sorted(glob.glob('shots/'+k+'-*.png'))]
  if not im: continue
  w,h=im[0].size;s=Image.new('RGB',(w*c,h*-(-len(im)//c)));[s.paste(i,((n%c)*w,(n//c)*h)) for n,i in enumerate(im)];s.save('shots/sheet_'+k+'.png')

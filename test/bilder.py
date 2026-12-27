# python3 test/bilder.py – setzt die Fotos aus test/bilder.cjs zu zwei kleinen Bildtafeln zusammen
from PIL import Image
P=Image.new('RGB',(720,650))
for i in range(15): P.paste(Image.open(f'shots/lp{i}.png').convert('RGB').resize((240,130),Image.LANCZOS),(i%3*240,i//3*130))
P.save('bilder/plaetze.webp',quality=72,method=6)
K=Image.new('RGB',(672,672))
for i in range(36):
    im=Image.open(f'shots/lk{i//4}.png').convert('RGB'); K.paste(im.crop((i%4*300,0,i%4*300+300,300)).resize((112,112),Image.LANCZOS),(i%6*112,i//6*112))
K.save('bilder/liga.webp',quality=78,method=6)
K=Image.new('RGB',(560,448))
for i in range(20): K.paste(Image.open(f'shots/kd{i//4}.png').convert('RGB').crop((i%4*300,0,i%4*300+300,300)).resize((112,112),Image.LANCZOS),(i%5*112,i//5*112))
K.save('bilder/kader.webp',quality=78,method=6)

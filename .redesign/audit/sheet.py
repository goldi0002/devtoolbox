import json,glob,os,sys
from PIL import Image,ImageDraw
shots=sorted(glob.glob('.redesign/audit/shots/*.png'))
per=12;cw,ch=640,400
os.makedirs('.redesign/audit/sheets',exist_ok=True)
for i in range(0,len(shots),per):
    chunk=shots[i:i+per];sheet=Image.new('RGB',(cw*3,(ch+22)*4),'white');d=ImageDraw.Draw(sheet)
    for j,f in enumerate(chunk):
        im=Image.open(f).convert('RGB').crop((240,0,1440,750)).resize((cw,ch))
        x,y=(j%3)*cw,(j//3)*(ch+22);sheet.paste(im,(x,y+22));d.text((x+6,y+5),os.path.basename(f)[:-4],fill='black')
    sheet.save(f'.redesign/audit/sheets/sheet-{i//per+1:02d}.png')
print(len(shots))

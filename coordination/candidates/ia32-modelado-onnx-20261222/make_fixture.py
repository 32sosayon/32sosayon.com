"""Synthetic cutout of a geometric stool; no copyrighted asset, no input private."""
from pathlib import Path
import sys
from PIL import Image,ImageDraw
im=Image.new('RGBA',(512,512))
d=ImageDraw.Draw(im)
# Three-quarter original stool: seat and 3 visible legs.
d.polygon([(107,208),(255,146),(409,205),(256,270)],fill=(181,116,49,255))
d.polygon([(107,208),(256,270),(256,299),(107,236)],fill=(129,74,30,255))
d.polygon([(256,270),(409,205),(409,234),(256,299)],fill=(110,63,27,255))
d.polygon([(123,243),(148,254),(145,404),(121,393)], fill=(130,76,34,255))
d.polygon([(256,297),(283,285),(283,440),(260,453)], fill=(159,100,42,255))
d.polygon([(385,244),(406,235),(406,378),(383,389)], fill=(110,64,28,255))
d.polygon([(256,173),(281,184),(279,318),(257,308)],fill=(95,56,28,255))
# The seat must occlude the rear leg; repaint seat.
d.polygon([(107,208),(255,146),(409,205),(256,270)],fill=(181,116,49,255))
d.polygon([(107,208),(256,270),(256,299),(107,236)],fill=(129,74,30,255))
d.polygon([(256,270),(409,205),(409,234),(256,299)],fill=(110,63,27,255))
im.save(sys.argv[1])

import re,os,tempfile,sys,json
t=open(sys.argv[1]).read(); B=re.findall(r"```python\n(.*?)```",t,re.S); os.chdir(tempfile.mkdtemp()); g={}
for b in B[:3]: exec(b,g)
print("####",g["may_buy"]("a",40),g["may_buy"]("a",40),g["may_buy"]("b",60),g["may_buy"]("n",float("nan")))
for i in range(4): r=g["may_buy"]("c%d"%i,50)
print("####",r); g["closed"](40,-31); print("####",g["may_buy"]("z",10)); open("guard.json","w").write("{")
try: g["may_buy"]("q",1); print("#### KÖTÜ")
except ValueError: print("#### bozuk dosya: hata verdi")
W="0x4200000000000000000000000000000000000011"
if len(sys.argv)>2: print("####",g["can_be_sold"]("0x940181a94A35A4569E4529A3CDfB74e38FD98631",W))

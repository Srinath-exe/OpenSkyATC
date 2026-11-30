# Counts only (no lines): right/wrong/non-commands sent per exam, for models scored by ml/rl/resume_v5.sh
import json, os
D="/root/atc-ship-voice/.tmp/gxo/"; EX="steps skywest indep stress held rows talk blind5".split(); M=("2m-free-v4","2m-free-v5"); T={m:[0]*6 for m in M}; Z={m:[0]*6 for m in M}
for e in EX:
    g={r["key"]:r for r in json.load(open(f"/root/atc/ml/s1/freeword/{e}.json"))}; out=[]
    for m in M:
        f=f"{D}{m}.{e}.json"
        if not os.path.exists(f): out.append(f"{m}: -"); continue
        x=[0]*6   # right wrong sent-nc model-right commands non-commands
        for y in json.load(open(f)):
            r=g[y["key"]]; c=y["chain"]
            if r["line"]=="SAY AGAIN": x[5]+=1; x[2]+= c["decision"]=="sent" and c.get("line") not in r.get("accept",[])
            else:
                x[4]+=1; x[3]+=bool(y["model"]["same"])
                if c["decision"]=="sent": x[0 if c["same"] else 1]+=1
        for k in range(6): Z[m][k]+=x[k]; T[m][k]+=0 if e=="blind5" else x[k]
        out.append(f"{m}: {x[0]}/{x[1]}/{x[2]} model {x[3]} of {x[4]}+{x[5]}")
    print(f"{e:8}", "   ".join(out))
for n,S in (("seven",T),("all 8",Z)): print(f"{n:8}", "   ".join(f"{m}: {S[m][0]}/{S[m][1]}/{S[m][2]} model {S[m][3]} of {S[m][4]}+{S[m][5]}" for m in M))

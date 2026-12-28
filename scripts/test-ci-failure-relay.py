import os, json, tempfile, urllib.request, textwrap
from pathlib import Path
from copy import deepcopy
from unittest.mock import patch

root=Path(__file__).resolve().parents[1]
relay=(root/'.github/workflows/development-continuation.yml').read_text()
watchdog=(root/'.github/workflows/development-watchdog.yml').read_text()
assert "github.event.workflow_run.conclusion == 'failure'" in relay
assert "github.event.workflow_run.event == 'pull_request'" in relay
assert '  schedule:' not in watchdog
assert 'issues: write' not in watchdog and 'pull-requests: write' not in watchdog
assert '/comments", {"body":' not in watchdog
block=relay.split("python3 - <<'PY'\n",1)[1].rsplit('\n          PY',1)[0]
src=textwrap.dedent(block)
repo='lsddreamming/earnly-arcade'
sha='a'*40
run={'id':123,'run_attempt':1,'head_sha':sha,'pull_requests':[{'number':99}]}
fresh={**run,'event':'pull_request','status':'completed','conclusion':'failure','head_repository':{'full_name':repo}}
pr={'state':'open','base':{'ref':'main'},'draft':False,'head':{'sha':sha,'repo':{'full_name':repo}}}
opt={'user':{'login':'lsddreamming'},'body':'<!-- earnly-fix-only -->'}
pause={'user':{'login':'lsddreamming'},'body':'<!-- earnly-fix-paused -->'}
dup={'user':{'login':'github-actions[bot]'},'body':f'<!-- earnly-fix-needed:{sha} -->'}
class Response:
 def __init__(self, obj): self.obj=obj; self.headers={}
 def read(self): return json.dumps(self.obj).encode()
 def __enter__(self): return self
 def __exit__(self,*args): pass
def run_case(name, *, comments=None, current=None, latest=None, job='failure', refetched=None, expect=False):
 comments=[opt] if comments is None else comments
 current=deepcopy(pr if current is None else current)
 latest=deepcopy(fresh if latest is None else latest)
 writes=[]; reads=0
 def fake(req,timeout=20):
  nonlocal reads
  path=req.full_url.split('/repos/'+repo+'/')[1].split('?')[0]
  if req.data is not None:
   writes.append((path,json.loads(req.data)))
   return Response({})
  if path=='actions/runs/123': return Response(latest)
  if path=='actions/runs/123/attempts/1/jobs': return Response({'jobs':[{'status':'completed','conclusion':job}]})
  if path==f'commits/{sha}/pulls': return Response([{'number':99}])
  if path=='pulls/99':
   reads+=1
   return Response(refetched if reads>1 and refetched is not None else current)
  if path=='issues/99/comments': return Response(comments)
  if path=='labels/earnly-ai-fix-needed': return Response({'name':'earnly-ai-fix-needed'})
  raise AssertionError(path)
 with tempfile.NamedTemporaryFile(mode='w') as event:
  json.dump({'workflow_run':run},event);event.flush()
  with patch.dict(os.environ,{'GITHUB_REPOSITORY':repo,'GITHUB_EVENT_PATH':event.name,'GH_TOKEN':'test-only'}),patch.object(urllib.request,'urlopen',fake):
   try:exec(src,{})
   except SystemExit:pass
 if expect:
  assert [p for p,_ in writes]==['issues/99/labels','issues/99/comments'],writes
  assert f'<!-- earnly-fix-needed:{sha} -->' in writes[1][1]['body']
 else: assert not writes,writes
 print('PASS',name)

run_case('confirmed current opted-in failure',expect=True)
run_case('no opt-in',comments=[])
run_case('paused after opt-in',comments=[opt,pause])
run_case('non-owner opt-in',comments=[{**opt,'user':{'login':'other'}}])
run_case('duplicate same-head signal',comments=[opt,dup])
run_case('cancelled-only job',job='cancelled')
run_case('obsolete attempt',latest={**fresh,'run_attempt':2})
run_case('successful latest run',latest={**fresh,'conclusion':'success'})
run_case('draft PR',current={**pr,'draft':True})
run_case('closed PR',current={**pr,'state':'closed'})
run_case('head changes during relay',refetched={**pr,'head':{**pr['head'],'sha':'b'*40}})
run_case('fork',current={**pr,'head':{**pr['head'],'repo':{'full_name':'fork/earnly-arcade'}}})

"""Private shared metronome store. JSON stdin/stdout; no HTTP or credentials."""
import json, os, re, sys, tempfile
from contextlib import contextmanager
from pathlib import Path

MAX_BYTES = 2_000_000

@contextmanager
def locked(directory):
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (directory / 'store.lock').open('a+b') as handle:
        if os.name == 'nt':
            import msvcrt
            handle.seek(0); handle.write(b'0'); handle.flush(); handle.seek(0)
            msvcrt.locking(handle.fileno(), msvcrt.LK_LOCK, 1)
        else:
            import fcntl
            fcntl.flock(handle, fcntl.LOCK_EX)
        try:
            yield
        finally:
            if os.name == 'nt':
                handle.seek(0); msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                fcntl.flock(handle, fcntl.LOCK_UN)

def identifier(value):
    if not isinstance(value, str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,100}', value):
        raise ValueError('id')
    return value

def apply(request, directory):
    with locked(directory):
        file = directory / 'state.local.json'
        state = json.loads(file.read_text('utf-8')) if file.exists() else {'revision':0,'items':[],'parking':{'first':'','second':''},'applied':[]}
        if request.get('action') == 'get':
            return {k:v for k,v in state.items() if k != 'applied'}
        if request.get('action') != 'mutate' or type(request.get('revision')) != int:
            raise ValueError('request')
        if request['revision'] != state['revision']:
            return {'conflict':True, **{k:v for k,v in state.items() if k != 'applied'}}
        ops = request.get('operations')
        if not isinstance(ops,list) or len(ops)>1000:
            raise ValueError('operations')
        # All validation and changes happen in memory before a single atomic write.
        for op in ops:
            opid=identifier(op.get('opid'))
            if opid in state['applied']:
                continue
            kind=op.get('kind')
            if kind=='add':
                item=op.get('item',{}); identifier(item.get('id'))
                text=item.get('text'); group=item.get('group'); selected=item.get('selected')
                if not isinstance(text,str) or not 1<=len(text.strip())<=500 or group not in ('negative','positive') or type(selected)!=bool:
                    raise ValueError('item')
                if not any(x['id']==item['id'] or (x['text']==text.strip() and x['group']==group) for x in state['items']):
                    state['items'].append({'id':item['id'],'text':text.strip(),'group':group,'selected':selected})
            elif kind=='edit':
                target=identifier(op.get('id'))
                text=op.get('text')
                if not isinstance(text,str) or not 1<=len(text.strip())<=500:
                    raise ValueError('text')
                text=text.strip()
                item=next((x for x in state['items'] if x['id']==target),None)
                if item and not any(x['id']!=target and x['group']==item['group'] and x['text']==text for x in state['items']):
                    item['text']=text
            elif kind in ('delete','select'):
                target=identifier(op.get('id'))
                if kind=='delete':
                    state['items']=[x for x in state['items'] if x['id']!=target]
                else:
                    if type(op.get('selected'))!=bool: raise ValueError('selected')
                    for x in state['items']:
                        if x['id']==target: x['selected']=op['selected']
            elif kind=='parking':
                if op.get('key') not in ('first','second') or not isinstance(op.get('text'),str) or len(op['text'])>2000:
                    raise ValueError('parking')
                state['parking'][op['key']]=op['text']
            else:
                raise ValueError('operation')
            state['applied'].append(opid)
        if len(state['items'])>5000: raise ValueError('too many items')
        state['applied']=state['applied'][-5000:];state['revision']+=1
        data=json.dumps(state,ensure_ascii=False).encode('utf-8')
        if len(data)>MAX_BYTES: raise ValueError('too large')
        descriptor,temp=tempfile.mkstemp(prefix='state-',suffix='.tmp',dir=directory)
        try:
            with os.fdopen(descriptor,'wb') as handle:
                handle.write(data);handle.flush();os.fsync(handle.fileno())
            os.replace(temp,file)
        finally:
            if os.path.exists(temp): os.unlink(temp)
        return {k:v for k,v in state.items() if k != 'applied'}

if __name__=='__main__':
    try:
        raw=sys.stdin.buffer.read(MAX_BYTES+1)
        if len(raw)>MAX_BYTES: raise ValueError('too large')
        root=Path(__file__).resolve().parent.parent/'metronom-data'
        result=apply(json.loads(raw),root)
        sys.stdout.buffer.write(json.dumps({'ok':True,**result},ensure_ascii=False).encode('utf-8'))
    except Exception:
        sys.stdout.write('{"ok":false,"error":"Shared store unavailable or invalid request"}')
        sys.exit(1)

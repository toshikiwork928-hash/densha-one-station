"""Validate the browser response in either Vite's decoded form or as raw .gz."""
import gzip
import hashlib
from pathlib import Path

def asset_digest(name,response):
    source=(Path(__file__).resolve().parents[3]/'src/world/field'/name).read_bytes()
    raw=gzip.decompress(source)
    data=response.body()
    assert response.status==200 and data in (source,raw),(name,response.status,len(data))
    return {'source':hashlib.sha256(source).hexdigest(),
            'glb':hashlib.sha256(raw).hexdigest(),'decoded':data==raw}

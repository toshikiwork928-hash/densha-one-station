"""Compare actual announcement files to dev and built Vite responses on loopback."""
import argparse
from http.client import HTTPConnection
from pathlib import Path


def check(port, files):
    print('127.0.0.1',port,flush=True)
    client=HTTPConnection('127.0.0.1',port,timeout=60)
    try:
        for path,data in files.items():
            for headers,code,expected in [({},200,data),({'Range':'bytes=1024-4095'},206,data[1024:4096])]:
                client.request('GET','/'+path,headers=headers)
                response=client.getresponse()
                assert response.status==code,(port,path,response.status)
                assert response.getheader('Content-Type','').startswith('audio/'),path
                if code==206:
                    assert response.getheader('Content-Range')==f'bytes 1024-4095/{len(data)}',path
                assert response.read()==expected,(port,path,code)
            print(path,len(data),'200 206',flush=True)
    finally:
        client.close()


def files(root):
    result={}
    for path in sorted(root.rglob('*.mp3')):
        assert path.resolve()==path.absolute(),path
        result[path.as_posix()]=path.read_bytes()
    assert len(result)==len(set(result.values()))==6
    return result


if __name__=='__main__':
    if not __debug__:raise RuntimeError('Run with assertions enabled')
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dev',type=int,nargs='+',required=True)
    parser.add_argument('--preview',type=int,nargs='+')
    args=parser.parse_args()
    original=files(Path('assets'))
    for port in args.dev:check(port,original)
    if args.preview:
        built=files(Path('dist/assets'))
        assert set(built.values())==set(original.values())
        for port in args.preview:check(port,{k.removeprefix('dist/'):v for k,v in built.items()})

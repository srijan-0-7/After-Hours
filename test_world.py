import server,asyncio,os,subprocess
os.environ['PORT']='8779'
orig=server.asset
def fixture(ws,req):
    if req.path=='/' and 'Accept-Encoding' in req.headers:del req.headers['Accept-Encoding']
    res=orig(ws,req)
    if req.path=='/':
        res.body=res.body.replace(b'return API})();',b'window.testBlocks={setBlock,getB,player,IDEF};return API})();')
        del res.headers['Content-Length']
        res.headers['Content-Length']=str(len(res.body))
    return res
server.asset=fixture
async def check():
    app=asyncio.create_task(server.run())
    await asyncio.sleep(.5)
    if app.done():return await app
    return await asyncio.to_thread(subprocess.call,['node','world_smoke.cjs'])
raise SystemExit(asyncio.run(check()))

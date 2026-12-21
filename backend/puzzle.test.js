const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const {generate,issue,check} = require('./services/puzzle');

function accepted(action,proof) {
  let pass=false;
  const req = {body:{puzzle:proof}};
  check(action)(req,{status(code){assert.equal(code,400);return this;},json(body){assert.equal(body.code,'PUZZLE');}},()=>{
    assert.equal(req.body.puzzle,undefined);
    pass=true;
  });
  return pass;
}
test('only matching single-use proof passes',()=>{
  for (const action of ['register','login']) {
    assert.equal(accepted(action,null),false);
    const id=issue(action,220);
    assert.equal(accepted(action,{id,x:221}),true);
    assert.equal(accepted(action,{id,x:221}),false);
    for (const offset of [-21,-20,-17,17,20,21]) {
      assert.equal(accepted(action,{id:issue(action,200),x:200+offset}),Math.abs(offset)<=20);
    }
    const bad=issue(action,200);
    assert.equal(accepted(action,{id:bad,x:221}),false);
    assert.equal(accepted(action,{id:bad,x:200}),false);
    assert.equal(accepted(action,{id:issue(action,200),x:'200'}),false);
  }
  assert.equal(accepted('register',{id:issue('login',220),x:220}),false);
});
test('proof expires after two minutes',t=>{
  const id=issue('login',130);
  const future=Date.now()+120001;
  t.mock.method(Date,'now',()=>future);
  assert.equal(accepted('login',{id,x:130}),false);
});
test('board and transparent piece render; refresh rotates photos',async()=>{
  const first=await generate('login');
  const second=await generate('login',first.photo);
  assert.notEqual(first.photo,second.photo);
  assert.equal('x' in first,false);
  const image=src=>sharp(Buffer.from(src.split(',')[1],'base64'));
  assert.equal((await image(first.board).metadata()).width,first.width);
  const piece=await image(first.piece).raw().toBuffer();
  assert.equal(piece.length,first.size*first.size*4);
  assert.equal(piece[3],0);
  assert.equal(piece[(40*first.size+35)*4+3],255);
  for (const name of require('fs').readdirSync(__dirname+'/puzzle-images')) {
    await sharp(__dirname+'/puzzle-images/'+name).resize(50).toBuffer();
  }
});

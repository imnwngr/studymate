'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

function node(tagName,namespaceURI){
  const classes=new Set();
  return {tagName,namespaceURI,children:[],attributes:{},listeners:{},textContent:'',
    classList:{add:key=>classes.add(key),remove:key=>classes.delete(key),
      contains:key=>classes.has(key),toggle:(key,enabled)=>enabled?classes.add(key):classes.delete(key)},
    append(...children){this.children.push(...children.flatMap(child=>child.tagName==='#fragment'?child.children:[child]));},
    replaceChildren(){this.children=[];},
    setAttribute(name,value){this.attributes[name]=value;},
    addEventListener(name,handler){this.listeners[name]=handler;}
  };
}

async function renderPopup(){
  const markup=fs.readFileSync(require.resolve('../popup.html'),'utf8');
  const nodes=new Map([...markup.matchAll(/<([a-z][a-z0-9]*)\b[^>]*\sid="([^"]+)"/g)].map(([,tag,id])=>[id,node(tag)]));
  const questions=nodes.get('questions');
  const statusMessage=node('span');
  let ready, failed;
  const scanned=new Promise((resolve,reject)=>{ready=resolve;failed=reject;});
  Object.defineProperty(statusMessage,'textContent',{set(value){
    if(value==='readReady')ready();
    if(nodes.get('status').className==='status error')failed(new Error(value));
  }});
  nodes.get('status').querySelector=selector=>selector==='.status-message'?statusMessage:null;
  nodes.get('siteStatus').dataset={};
  function find(element,id){
    if(element.id===id)return element;
    for(const child of element.children){const match=find(child,id);if(match)return match;}
    return null;
  }
  const mockQuestions=[
    {id:'q1',kind:'dropdown',context:'Fallback',localContext:'  Choose   <first>  ',options:['First','Second'],applyable:true},
    {id:'q2',kind:'audioRecording',context:'Record a phrase',applyable:false}
  ];
  const document={body:node('body'),getElementById:id=>nodes.get(id)||find(questions,id),
    createElement:node,createElementNS:(ns,tag)=>node(tag,ns),createDocumentFragment:()=>node('#fragment'),
    querySelectorAll:()=>[]};
  const ctx=vm.createContext({URL,document,console:{info(){}},
    chrome:{tabs:{query:async()=>[{id:3,url:'https://fixture.example/'}]},
      webNavigation:{getAllFrames:async()=>[{frameId:0}]},
      storage:{local:{get:async()=>({})}}},
    SparkAppearance:{apply(){}},SparkI18n:{setLanguage(){},setTheme(){},t:key=>key},
    SparkFrameAccess:{async send(_chrome,_tab,_frame,message){
      assert.equal(message.type,'SPARK_SCAN');
      return {ok:true,result:{title:'Synthetic exercise',questions:mockQuestions}};
    }}
  });
  for(const file of ['../core/site-registry.js','../popup.js']){
    vm.runInContext(fs.readFileSync(require.resolve(file),'utf8'),ctx,{filename:file});
  }
  await scanned;
  return {document,cards:questions.children};
}

test('popup scan renders native question summaries with literal text, badge, and SVG', {timeout:2000}, async()=>{
  const {document,cards}=await renderPopup();
  assert.deepEqual(cards.map(card=>[card.tagName,card.id,card.open]),[
    ['details','card-q1',true],['details','card-q2',false]
  ]);
  const header=cards[0].children[0];
  assert.equal(header.tagName,'summary');
  const [index,headline,ending]=header.children;
  assert.equal(index.textContent,'01');
  assert.deepEqual(headline.children.map(child=>child.textContent),['question 1','Choose <first>']);
  assert.equal(document.getElementById('badge-q1'),ending.children[0]);
  assert.equal(ending.children[0].hidden,true);
  assert.equal(ending.children[1].namespaceURI,'http://www.w3.org/2000/svg');
  assert.equal(ending.children[1].attributes.viewBox,'0 0 24 24');
  assert.equal(document.getElementById('answer-q2'),null,'recording card remains informational');
});

test('editing a rendered answer toggles its badge and keeps submission disabled', {timeout:2000}, async()=>{
  const {document}=await renderPopup();
  const answer=document.getElementById('answer-q1');
  const badge=document.getElementById('badge-q1');
  const card=document.getElementById('card-q1');
  const submit=document.getElementById('submitNext');
  assert.equal(answer.tagName,'select');
  assert.deepEqual(answer.children.map(option=>option.value),['','First','Second']);
  submit.disabled=false;
  answer.value='First';
  answer.listeners.input();
  assert.equal(badge.hidden,false);
  assert.equal(card.classList.contains('has-answer'),true);
  assert.equal(submit.disabled,true);
  answer.value='';
  answer.listeners.input();
  assert.equal(badge.hidden,true);
  assert.equal(card.classList.contains('has-answer'),false);
});

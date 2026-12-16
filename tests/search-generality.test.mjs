import test from 'node:test';
import assert from 'node:assert/strict';
import {searchHazardsDetailed,searchHazardIssuesDetailed} from '../web/js/search.js';
import {generalityScore} from '../web/js/search-generality.js';

const row=(id,title,extra={})=>({id,title,searchText:title.toLowerCase(),aliases:[],keywords:[],lawNames:[],places:[],levels:[],scopes:['全国'],category:'电气安全',status:'已核验',mode:'direct',...extra});
// 标题取自已发布条目；场所写法与条目一致。
const rows=[
  row('POWDER','粉末静电喷涂工作区的金属部件未跨接接地',{places:['粉末静电喷涂工作区'],category:'粉尘防爆'}),
  row('FLANGE','管道连接法兰未采用跨接线',{places:['粉尘除尘系统管道连接法兰'],category:'粉尘防爆'}),
  row('OIL','装油鹤管、管道、罐车未跨接和接地',{places:['装油鹤管及管道','装油罐车'],category:'危化品与燃气'}),
  row('BOX','装有电器的可开启配电箱（柜）门与金属框架未可靠连接',{places:['通用场所'],keywords:['跨接'],searchText:'装有电器的可开启配电箱 柜 门与金属框架未可靠连接 跨接'}),
  row('LOCAL_TRAIN','新进人员上岗前培训记录考核缺失',{places:['江苏省行政区域内从业人员'],scopes:['江苏'],category:'安全管理与培训'}),
  row('ARCHIVE','未建立安全生产教育培训档案并如实记录',{places:['通用场所'],searchText:'未建立安全生产教育培训档案并如实记录 培训记录',category:'安全管理与培训'}),
];

test('通用条目排在行业或地方专项条目前面',()=>{
  const result=searchHazardsDetailed(rows,'跨接');
  assert.equal(result.rows[0].id,'BOX');
  assert.ok(result.rows.findIndex(r=>r.id==='POWDER')>0);
});

test('问法点名行业时，该行业条目不再降权',()=>{
  const result=searchHazardsDetailed(rows,'喷涂 跨接');
  assert.equal(result.rows[0].id,'POWDER');
  const named=generalityScore(rows[0],'粉末喷涂');
  const unnamed=generalityScore(rows[0],'跨接');
  assert.ok(named>unnamed);
});

test('地方条目在问法未提地方时排后，提到时不扣分',()=>{
  const local=rows.find(r=>r.id==='LOCAL_TRAIN');
  assert.ok(generalityScore(local,'培训记录')<generalityScore(local,'江苏 培训记录'));
});

test('口语里的“没有”“没”不当作必须出现的词',()=>{
  const result=searchHazardIssuesDetailed(rows,'没有培训记录');
  assert.ok(result.rows.length>=1);
  assert.equal(result.rows[0].id,'ARCHIVE');
  assert.doesNotMatch(result.interpretedQuery||'',/没/);
});

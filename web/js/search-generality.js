'use strict';
// How broadly a published item applies, used only to order candidates that
// already matched. It never adds or removes a result, and it never decides
// whether an item applies to a real site.
//
// The idea is simple: when an inspector types a common word such as “跨接”,
// rules for ordinary workplaces come first; rules limited to one process,
// industry, building type or local supplement follow. Naming that process or
// place in the query (粉尘、喷涂、南京……) removes its penalty.

const normal = value => String(value ?? '').normalize('NFKC').toLowerCase();

// Specialised processes, industries and building types. Each family is
// penalised once when the item names it and the query does not.
export const NICHE_FAMILIES = [
  ['粉尘', /粉尘|除尘|喷粉|粉末|积尘|木粉/],
  ['涂装', /喷涂|喷漆|涂装|调漆|涂料|静电喷/],
  ['油品与装卸', /装油|油品|输油|鹤管|罐车|烃类|加油站|油气|油罐|码头|船/],
  ['冶金铸造电镀', /电镀|铸造|熔融|冶金|压铸|熔炼|高温金属/],
  ['游乐索道', /索道|游乐/],
  ['锅炉', /锅炉/],
  ['电梯', /电梯/],
  ['施工', /建筑施工|市政|施工现场|施工临时|工地/],
  ['餐饮', /餐饮|饭店|厨房|食堂/],
  ['科研实验', /科研|实验室|化验|试剂/],
  ['危险废物', /危险废物|危废/],
  ['危化品', /危险化学品|危化|重大危险源|剧毒/],
  ['有限空间', /有限空间/],
  ['矿山', /煤矿|矿山|尾矿|井下/],
  ['特殊建筑', /托育|养老|学校|医院|高层建筑|地下公共建筑|人员密集|商业综合体|宾馆|酒店/],
  ['仓储', /仓储|仓库|库房|冷库/],
  ['环保设施', /废气|污水|治理工程|治理设施/],
  ['燃气', /燃气|液化石油气|液化气/],
  ['电动自行车', /电动自行车|电瓶车|电动车/],
  ['静电', /静电/],
  ['特种设备管理岗', /安全总监|安全员/],
];

// Places that mean “any ordinary workplace or unit”.
const GENERAL_PLACE = /^(?:通用场所|生产经营单位|用人单位|工贸企业|生产车间|生产现场|依法承担消防安全责任的建筑、场所或单位|生产经营单位及相关安全管理活动|生产经营单位及应急准备、事故报告和应急处置相关活动|电气设备安装、运行、检维修及用电相关场所|存在职业病危害因素的用人单位及相关作业场所|使用特种设备的单位)$/;
const LOCAL = /南京|江苏/;
// Titles that are one clause's numeric or conditional sub-case.
const CONDITIONAL_TITLE = /^(?:当|如|若|在.{0,12}时)|时[，,]|\d+(?:\.\d+)?\s*(?:m|cm|mm|Ω|kΩ|mpa|kpa|%|℃|s|min|h)(?![a-z])/i;

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

/**
 * @param {object} row  published search-index row
 * @param {string} query the user's words (and any chosen scene), used only to
 *                       lift the penalty for a niche the user named
 * @returns {number} about -45 (narrow) to +20 (general)
 */
export function generalityScore(row = {}, query = '') {
  const q = normal(query);
  const title = normal(row.title);
  const places = (row.places || []).map(normal);
  const scopes = row.scopes || [];
  const niche = normal([row.title, ...(row.places || []), ...(row.sceneTags || []), row.displayCategory ?? row.category ?? ''].join(' '));
  let score = 0;

  if (places.some(place => GENERAL_PLACE.test(place))) score += 12;
  else if (!places.length) score += 4;
  if (places.length && places.every(place => place.startsWith('限'))) score -= 8;

  const local = scopes.some(scope => LOCAL.test(scope)) || places.some(place => LOCAL.test(place));
  if (local && !LOCAL.test(q)) score -= 14;
  else if (scopes.includes('全国')) score += 4;

  let familyPenalty = 0;
  for (const [, pattern] of NICHE_FAMILIES) {
    if (pattern.test(niche) && !pattern.test(q)) familyPenalty += 16;
  }
  score -= Math.min(familyPenalty, 36);

  if (CONDITIONAL_TITLE.test(title) && !/\d/.test(q)) score -= 6;
  if (row.mode === 'direct' || row.mode === '直接适用') score += 3;
  return clamp(score, -45, 20);
}

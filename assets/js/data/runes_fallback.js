/* 主流符文参考配置（当 OP.GG 实时数据暂缺 rune 字段时兜底展示，严格复用 META.runes / META.styles 官方 ID 与图标） */
window.LOL_RUNES_FALLBACK = (function () {
  'use strict';
  // 常用主流符文模板（均含 3 个属性小符文 shards）
  const PRESETS = {
    conq_resolve:  { ps: '8000', ss: '8400', ids: ['8010', '9111', '9104', '8299', '8473', '8451'], shards: ['5005', '5008', '5001'], label: '征服者 · 坚决' },
    conq_dom:      { ps: '8000', ss: '8100', ids: ['8010', '9111', '9104', '8299', '8143', '8135'], shards: ['5005', '5008', '5001'], label: '征服者 · 主宰' },
    conq_insp:     { ps: '8000', ss: '8300', ids: ['8010', '9111', '9104', '8299', '8304', '8347'], shards: ['5005', '5008', '5001'], label: '征服者 · 启迪' },
    conq_sorc:     { ps: '8000', ss: '8200', ids: ['8010', '9111', '9104', '8299', '8275', '8234'], shards: ['5005', '5008', '5001'], label: '征服者 · 巫术' },
    lt_resolve:    { ps: '8000', ss: '8400', ids: ['8008', '9111', '9104', '8299', '8473', '8451'], shards: ['5005', '5008', '5001'], label: '致命节奏 · 坚决' },
    lt_insp:       { ps: '8000', ss: '8300', ids: ['8008', '9101', '9104', '8014', '8304', '8345'], shards: ['5005', '5008', '5001'], label: '致命节奏 · 启迪' },
    lt_jg:         { ps: '8000', ss: '8300', ids: ['8008', '9111', '9104', '8299', '8304', '8347'], shards: ['5005', '5008', '5001'], label: '致命节奏 · 启迪（打野）' },
    conq_jg:       { ps: '8000', ss: '8300', ids: ['8010', '9111', '9104', '8299', '8304', '8347'], shards: ['5005', '5008', '5001'], label: '征服者 · 启迪（打野）' },
    hob_jg:        { ps: '8100', ss: '8300', ids: ['9923', '8126', '8140', '8135', '8304', '8410'], shards: ['5005', '5008', '5001'], label: '丛刃 · 启迪（打野）' },
    phase_jg:      { ps: '8200', ss: '8300', ids: ['8230', '8275', '8234', '8232', '8304', '8347'], shards: ['5005', '5008', '5001'], label: '相位猛冲 · 启迪（打野）' },
    pta_insp:      { ps: '8000', ss: '8300', ids: ['8005', '9111', '9104', '8014', '8304', '8345'], shards: ['5005', '5008', '5001'], label: '强攻 · 启迪' },
    pta_resolve:   { ps: '8000', ss: '8400', ids: ['8005', '9111', '9104', '8299', '8473', '8451'], shards: ['5005', '5008', '5001'], label: '强攻 · 坚决' },
    fleet_insp:    { ps: '8000', ss: '8300', ids: ['8021', '8009', '9103', '8014', '8304', '8345'], shards: ['5005', '5008', '5001'], label: '迅捷步法 · 启迪' },
    grasp_insp:    { ps: '8400', ss: '8300', ids: ['8437', '8446', '8444', '8451', '8345', '8410'], shards: ['5007', '5008', '5001'], label: '不灭之握 · 启迪' },
    grasp_prec:    { ps: '8400', ss: '8000', ids: ['8437', '8446', '8473', '8451', '9111', '9104'], shards: ['5005', '5008', '5001'], label: '不灭之握 · 精密' },
    after_insp:    { ps: '8400', ss: '8300', ids: ['8439', '8463', '8473', '8451', '8306', '8347'], shards: ['5007', '5001', '5001'], label: '余震 · 启迪' },
    guard_insp:    { ps: '8400', ss: '8300', ids: ['8465', '8463', '8473', '8453', '8345', '8347'], shards: ['5007', '5001', '5001'], label: '守护者 · 启迪' },
    elec_sorc:     { ps: '8100', ss: '8200', ids: ['8112', '8143', '8140', '8106', '8226', '8237'], shards: ['5008', '5008', '5011'], label: '电刑 · 巫术' },
    elec_prec:     { ps: '8100', ss: '8000', ids: ['8112', '8143', '8140', '8135', '9111', '8014'], shards: ['5008', '5008', '5011'], label: '电刑 · 精密' },
    dh_sorc:       { ps: '8100', ss: '8200', ids: ['8128', '8126', '8140', '8135', '8210', '8236'], shards: ['5008', '5008', '5001'], label: '黑暗收割 · 巫术' },
    hob_prec:      { ps: '8100', ss: '8000', ids: ['9923', '8143', '8140', '8135', '9111', '8014'], shards: ['5005', '5008', '5011'], label: '丛刃 · 精密' },
    comet_insp:    { ps: '8200', ss: '8300', ids: ['8229', '8226', '8210', '8237', '8345', '8347'], shards: ['5008', '5008', '5011'], label: '奥术彗星 · 启迪' },
    aery_insp:     { ps: '8200', ss: '8300', ids: ['8214', '8226', '8210', '8237', '8345', '8347'], shards: ['5008', '5008', '5011'], label: '召唤：艾黎 · 启迪' },
    aery_resolve:  { ps: '8200', ss: '8400', ids: ['8214', '8226', '8210', '8237', '8473', '8453'], shards: ['5007', '5008', '5011'], label: '召唤：艾黎 · 坚决' },
    phase_resolve: { ps: '8200', ss: '8400', ids: ['8230', '8275', '8234', '8236', '8444', '8451'], shards: ['5008', '5008', '5001'], label: '相位猛冲 · 坚决' },
    fs_sorc:       { ps: '8300', ss: '8200', ids: ['8369', '8304', '8345', '8347', '8226', '8237'], shards: ['5008', '5008', '5001'], label: '先攻 · 巫术' }
  };

  // 热门英雄专属符文映射（优先命中）
  const BY_CHAMP = {
    Jax: 'grasp_prec',
    Chogath: 'grasp_insp',
    Darius: 'conq_sorc',
    Garen: 'conq_sorc',
    Aatrox: 'conq_resolve',
    Fiora: 'grasp_prec',
    Riven: 'conq_resolve',
    Camille: 'grasp_insp',
    Irelia: 'lt_resolve',
    Sett: 'conq_resolve',
    Mordekaiser: 'conq_resolve',
    Renekton: 'pta_resolve',
    Ornn: 'grasp_insp',
    Malphite: 'comet_insp',
    Sion: 'grasp_insp',
    DrMundo: 'grasp_insp',
    KSante: 'grasp_insp',
    Gwen: 'conq_resolve',
    Ambessa: 'conq_resolve',
    Teemo: 'pta_resolve',
    Kayle: 'pta_resolve',
    Tryndamere: 'lt_resolve',
    Jayce: 'phase_resolve',
    Gnar: 'fleet_insp',
    Kennen: 'aery_resolve',
    Rumble: 'comet_insp',
    Nasus: 'grasp_insp',
    Yorick: 'grasp_insp',
    Illaoi: 'grasp_insp',
    Gangplank: 'grasp_insp',
    Vladimir: 'phase_resolve',
    Yasuo: 'lt_resolve',
    Yone: 'lt_resolve',
    Zed: 'elec_sorc',
    Ahri: 'elec_sorc',
    Akali: 'elec_resolve' in PRESETS ? 'elec_resolve' : 'conq_resolve',
    Sylas: 'conq_resolve',
    Leblanc: 'elec_sorc',
    Katarina: 'conq_dom',
    Syndra: 'fs_sorc',
    Orianna: 'aery_insp',
    Viktor: 'aery_insp',
    Lux: 'comet_insp',
    Zoe: 'elec_sorc',
    Aurora: 'elec_sorc',
    Hwei: 'comet_insp',
    Vex: 'elec_sorc',
    Talon: 'elec_prec',
    Fizz: 'elec_sorc',
    Kassadin: 'fleet_insp',
    Ryze: 'phase_resolve',
    Anivia: 'elec_sorc',
    LeeSin: 'conq_insp',
    Viego: 'conq_insp',
    Graves: 'fleet_insp',
    MasterYi: 'lt_insp',
    Khazix: 'dh_sorc',
    Rengar: 'conq_insp',
    Kayn: 'conq_insp',
    Hecarim: 'phase_resolve',
    JarvanIV: 'conq_insp',
    XinZhao: 'conq_insp',
    Vi: 'conq_insp',
    Nocturne: 'conq_insp',
    Amumu: 'after_insp',
    Sejuani: 'after_insp',
    Nunu: 'phase_resolve',
    Evelynn: 'elec_sorc',
    Elise: 'elec_sorc',
    Nidalee: 'dh_sorc',
    Kindred: 'pta_insp',
    Lillia: 'conq_insp',
    Briar: 'pta_insp',
    Belveth: 'conq_insp',
    Warwick: 'pta_resolve',
    Jinx: 'lt_insp',
    Kaisa: 'pta_insp',
    Ezreal: 'pta_insp',
    Caitlyn: 'fleet_insp',
    Jhin: 'fleet_insp',
    Ashe: 'lt_insp',
    Vayne: 'lt_insp',
    Lucian: 'pta_insp',
    MissFortune: 'pta_insp',
    Draven: 'pta_insp',
    Samira: 'conq_dom',
    Tristana: 'hob_prec',
    Sivir: 'lt_insp',
    Xayah: 'lt_insp',
    Aphelios: 'fleet_insp',
    Zeri: 'lt_insp',
    Smolder: 'fleet_insp',
    Thresh: 'after_insp',
    Nautilus: 'after_insp',
    Leona: 'after_insp',
    Alistar: 'after_insp',
    Blitzcrank: 'after_insp',
    Rell: 'after_insp',
    Braum: 'guard_insp',
    Lulu: 'aery_resolve',
    Janna: 'aery_resolve',
    Nami: 'aery_resolve',
    Soraka: 'aery_resolve',
    Milio: 'aery_resolve',
    Yuumi: 'aery_resolve',
    Pyke: 'hob_prec',
    Morgana: 'comet_insp',
    Karma: 'aery_resolve',
    Senna: 'fleet_insp'
  };

  // 打野专属符文覆盖（严禁把上单不灭之握/爆破套给打野！）
  const BY_CHAMP_JG = {
    Jax: 'lt_jg',
    Chogath: 'hob_jg',
    Darius: 'phase_jg',
    Garen: 'conq_jg',
    Sion: 'phase_jg',
    Mordekaiser: 'conq_jg',
    Yorick: 'conq_jg',
    Poppy: 'phase_jg',
    DrMundo: 'fleet_insp',
    Rumble: 'dh_sorc',
    Brand: 'dh_sorc',
    Zyra: 'dh_sorc',
    Morgana: 'dh_sorc',
    Karthus: 'dh_sorc',
    Talon: 'elec_prec',
    Zed: 'conq_jg',
    Gwen: 'conq_jg',
    Teemo: 'pta_insp',
    Sett: 'conq_jg',
    Nasus: 'fleet_insp',
    Volibear: 'pta_insp',
    Udyr: 'conq_jg',
    Skarner: 'after_insp',
    Trundle: 'lt_jg'
  };

  function get(champ, lane) {
    if (!champ) return null;
    if (lane === 'jungle') {
      if (BY_CHAMP_JG[champ.id] && PRESETS[BY_CHAMP_JG[champ.id]]) {
        return Object.assign({ _fallback: true }, PRESETS[BY_CHAMP_JG[champ.id]]);
      }
      // 若 BY_CHAMP 中配置了纯对线符文（不灭之握/爆破），打野强制切换为野区专属符文
      const baseKey = BY_CHAMP[champ.id];
      if (baseKey && !/^grasp_/.test(baseKey) && PRESETS[baseKey]) {
        return Object.assign({ _fallback: true }, PRESETS[baseKey]);
      }
      const cls = champ.cls;
      if (['tank', 'vanguard', 'catcher'].includes(cls)) return Object.assign({ _fallback: true }, PRESETS.after_insp);
      if (['assassin', 'burst', 'poke', 'magesup'].includes(cls)) return Object.assign({ _fallback: true }, champ.dmg === 'ap' ? PRESETS.dh_sorc : PRESETS.elec_prec);
      if (cls === 'marksman') return Object.assign({ _fallback: true }, PRESETS.lt_jg);
      return Object.assign({ _fallback: true }, PRESETS.conq_jg);
    }
    if (BY_CHAMP[champ.id] && PRESETS[BY_CHAMP[champ.id]]) {
      return Object.assign({ _fallback: true }, PRESETS[BY_CHAMP[champ.id]]);
    }
    const cls = champ.cls;
    let key = 'conq_resolve';
    if (cls === 'marksman') key = 'lt_insp';
    else if (cls === 'assassin') key = champ.dmg === 'ap' ? 'elec_sorc' : 'elec_prec';
    else if (cls === 'burst') key = 'elec_sorc';
    else if (cls === 'poke') key = 'comet_insp';
    else if (cls === 'battle') key = 'conq_resolve';
    else if (cls === 'tank') key = 'grasp_insp';
    else if (cls === 'vanguard') key = 'after_insp';
    else if (cls === 'catcher') key = 'after_insp';
    else if (cls === 'enchanter') key = 'aery_resolve';
    else if (cls === 'magesup') key = 'comet_insp';
    else if (cls === 'juggernaut') key = 'conq_resolve';
    else if (cls === 'skirmisher') key = 'conq_resolve';
    return Object.assign({ _fallback: true }, PRESETS[key]);
  }

  return { get };
})();

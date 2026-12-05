'use strict';
// Lint rules, control verification state, trace rows, and region summary.

const { ID_FIELD, TABLES, rowId } = require('./model');

const SEVERITY = {
  RFL001: 'ERROR', RFL002: 'ERROR', RFL003: 'ERROR', RFL004: 'ERROR',
  RFL010: 'ERROR', RFL011: 'WARN', RFL012: 'ERROR', RFL013: 'ERROR',
  RFL014: 'WARN', RFL015: 'INFO',
  RFL020: 'ERROR', RFL021: 'WARN', RFL022: 'ERROR', RFL023: 'WARN',
  RFL030: 'ERROR', RFL031: 'ERROR', RFL032: 'WARN', RFL033: 'ERROR',
  RFL034: 'WARN', RFL035: 'WARN', RFL036: 'WARN',
};

const OPTIONS = ['design', 'protective', 'information'];
const IMPLEMENTED = ['Y', 'N'];
const RESULTS = ['pass', 'fail', 'not_run'];

// Required cells (RFL003). List cells are not here: RFL010 and RFL012 cover an
// empty control list and an empty requirement list with a more exact message.
const REQUIRED = {
  hazards: ['hazard_id', 'hazard', 'hazardous_situation', 'harm', 'severity', 'probability'],
  controls: ['control_id', 'description', 'option', 'implemented'],
  requirements: ['req_id', 'text'],
  tests: ['test_id', 'result'],
};

const TRACE_COLUMNS = [
  'hazard_id', 'initial_region', 'control_id', 'option', 'control_state',
  'req_id', 'test_id', 'result', 'residual_region',
];

// Return the cell as an integer 1..levels, or null.
function parseLevel(cell, levels) {
  if (!/^[0-9]+$/.test(cell)) return null;
  const value = Number(cell);
  return value >= 1 && value <= levels ? value : null;
}

// Keep the first copy of each item, in order.
const unique = (items) => [...new Set(items)];

// Compare two strings by code unit, like the original sort.
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// The model plus indexes and derived values that the rules share.
class RiskFile {
  constructor(model, policy) {
    this.model = model;
    this.policy = policy;
    // Index by ID. The first row wins when an ID repeats (RFL001 reports it).
    this.index = {};
    for (const table of TABLES) {
      const idx = new Map();
      for (const row of model[table]) {
        const key = row[ID_FIELD[table]];
        if (key && !idx.has(key)) idx.set(key, row);
      }
      this.index[table] = idx;
    }
    this.linkedReqs = new Set(model.controls.flatMap((c) => c.requirement_ids));
    this.usedControls = new Set(model.hazards.flatMap((h) => h.control_ids));
    this.usedTests = new Set(model.requirements.flatMap((r) => r.test_ids));
  }

  // Region for two cells, or null when a cell is not a valid level.
  region(sevCell, probCell) {
    const s = parseLevel(sevCell, this.policy.severityLevels);
    const p = parseLevel(probCell, this.policy.probabilityLevels);
    if (s === null || p === null) return null;
    return this.policy.region(s, p);
  }

  initialRegion(h) { return this.region(h.severity, h.probability); }

  residualRegion(h) { return this.region(h.residual_severity, h.residual_probability); }

  // Controls of a hazard that exist. Missing references are skipped.
  hazardControls(h) {
    const idx = this.index.controls;
    return unique(h.control_ids).filter((c) => idx.has(c)).map((c) => idx.get(c));
  }

  // Return { state, failed, notRun, noTests }.
  //   verified: every linked requirement has a test and every test is pass.
  //   failed: any of those tests is fail.
  //   open: all other cases, which include a control with no requirement.
  controlState(control) {
    const reqs = this.index.requirements;
    const tests = this.index.tests;
    const failed = [];
    const notRun = [];
    const noTests = [];
    const goodReqs = unique(control.requirement_ids).filter((r) => reqs.has(r)).map((r) => reqs.get(r));
    let allPass = goodReqs.length > 0;
    for (const req of goodReqs) {
      const goodTests = unique(req.test_ids).filter((t) => tests.has(t)).map((t) => tests.get(t));
      if (goodTests.length === 0) {
        noTests.push(req.req_id);
        allPass = false;
      }
      for (const test of goodTests) {
        if (test.result === 'fail') {
          failed.push(test.test_id);
        } else if (test.result !== 'pass') {
          allPass = false;
          if (test.result === 'not_run') notRun.push(test.test_id);
        }
      }
    }
    let state = 'open';
    if (failed.length) state = 'failed';
    else if (allPass) state = 'verified';
    return { state, failed: unique(failed), notRun: unique(notRun), noTests };
  }
}

// Run every rule and return the sorted findings.
function lint(model, policy) {
  const rf = new RiskFile(model, policy);
  const found = [];
  const add = (table, row, rule, message) => {
    found.push({ table, id: rowId(table, row), rule, severity: SEVERITY[rule], message });
  };
  checkTables(rf, add);
  checkHazards(rf, add);
  checkControls(rf, add);
  checkRequirements(rf, add);
  checkTests(rf, add);
  return sortFindings(found);
}

// Sort by table (hazards, controls, requirements, tests), then ID, then rule, then message.
function sortFindings(findings) {
  return [...findings].sort((a, b) => (
    TABLES.indexOf(a.table) - TABLES.indexOf(b.table)
    || cmp(a.id, b.id) || cmp(a.rule, b.rule) || cmp(a.message, b.message)
  ));
}

// RFL001 to RFL004: IDs, references, required cells, allowed values.
function checkTables(rf, add) {
  const refs = {
    hazards: ['control_ids', 'controls', 'control'],
    controls: ['requirement_ids', 'requirements', 'requirement'],
    requirements: ['test_ids', 'tests', 'test'],
  };
  for (const table of TABLES) {
    const rows = rf.model[table];
    const idField = ID_FIELD[table];
    const counts = new Map();
    for (const r of rows) if (r[idField]) counts.set(r[idField], (counts.get(r[idField]) || 0) + 1);
    const reported = new Set();
    for (const row of rows) {
      const key = row[idField];
      if ((counts.get(key) || 0) > 1 && !reported.has(key)) {
        reported.add(key);
        add(table, row, 'RFL001', `ID appears ${counts.get(key)} times in ${table}`);
      }
      if (refs[table]) {
        const [field, target, noun] = refs[table];
        for (const ref of row[field]) {
          if (!rf.index[target].has(ref)) add(table, row, 'RFL002', `${field} references missing ${noun} ${ref}`);
        }
      }
      for (const col of REQUIRED[table]) {
        if (!row[col]) add(table, row, 'RFL003', `required cell '${col}' is empty`);
      }
      checkValues(rf, table, row, add);
    }
  }
}

// RFL004: levels and enumerated values.
function checkValues(rf, table, row, add) {
  const pol = rf.policy;
  if (table === 'hazards') {
    const levelCols = [
      ['severity', pol.severityLevels], ['probability', pol.probabilityLevels],
      ['residual_severity', pol.severityLevels], ['residual_probability', pol.probabilityLevels],
    ];
    for (const [col, levels] of levelCols) {
      if (row[col] && parseLevel(row[col], levels) === null) {
        add(table, row, 'RFL004', `${col} '${row[col]}' is not an integer 1..${levels}`);
      }
    }
  }
  const allowed = {
    controls: [['option', OPTIONS], ['implemented', IMPLEMENTED]],
    tests: [['result', RESULTS]],
  }[table] || [];
  for (const [col, values] of allowed) {
    if (row[col] && !values.includes(row[col])) {
      add(table, row, 'RFL004', `${col} '${row[col]}' is not one of ${values.join('|')}`);
    }
  }
}

// RFL010 and RFL030 to RFL036.
function checkHazards(rf, add) {
  const { severityLevels, probabilityLevels } = rf.policy;
  for (const h of rf.model.hazards) {
    if (!h.hazard_id) continue;
    const init = rf.initialRegion(h);
    const res = rf.residualRegion(h);
    const controls = rf.hazardControls(h);
    const allInfo = controls.length > 0 && controls.every((c) => c.option === 'information');
    const s0 = parseLevel(h.severity, severityLevels);
    const p0 = parseLevel(h.probability, probabilityLevels);
    const s1 = parseLevel(h.residual_severity, severityLevels);
    const p1 = parseLevel(h.residual_probability, probabilityLevels);
    // The original prints a missing level as "None".
    const show = (v) => (v === null ? 'None' : v);

    if ((init === 'R' || init === 'U') && h.control_ids.length === 0) {
      add('hazards', h, 'RFL010', `initial risk ${init} (S${show(s0)} P${show(p0)}) and no risk control`);
    }
    if (h.control_ids.length > 0 && !(h.residual_severity && h.residual_probability)) {
      add('hazards', h, 'RFL030', 'hazard has risk controls but no residual severity or probability');
    }
    if (res === 'U' && !h.benefit_risk_ref) {
      add('hazards', h, 'RFL031', `residual risk U (S${show(s1)} P${show(p1)}) and no benefit-risk reference`);
    }
    if (res === 'R' && !h.benefit_risk_ref) {
      add('hazards', h, 'RFL032', `residual risk R (S${show(s1)} P${show(p1)}) and no benefit-risk reference`);
    }
    if (s0 !== null && s1 !== null && s1 > s0) {
      add('hazards', h, 'RFL033', `residual severity ${s1} is higher than initial severity ${s0}`);
    } else if (p0 !== null && p1 !== null && p1 > p0) {
      add('hazards', h, 'RFL033', `residual probability ${p1} is higher than initial probability ${p0}`);
    }
    if (s0 !== null && s1 !== null && s1 < s0 && allInfo) {
      add('hazards', h, 'RFL034', `severity goes down from ${s0} to ${s1} with information-only controls`);
    }
    if (init === 'U' && allInfo) {
      add('hazards', h, 'RFL035',
        "initial risk U and all controls are 'information'; design and protective options come first");
    }
    if (controls.length > 0 && res === 'U' && controls.every((c) => rf.controlState(c).state === 'verified')) {
      add('hazards', h, 'RFL036', 'all controls are verified but residual risk is still U; check the evaluation');
    }
  }
}

// RFL011, RFL012, and RFL020 to RFL022.
function checkControls(rf, add) {
  const withResidual = new Set(
    rf.model.hazards
      .filter((h) => h.residual_severity || h.residual_probability)
      .flatMap((h) => h.control_ids),
  );
  for (const c of rf.model.controls) {
    const cid = c.control_id;
    if (!cid) continue;
    if (!rf.usedControls.has(cid)) add('controls', c, 'RFL011', 'control is linked from no hazard (orphan)');
    if (c.requirement_ids.length === 0) add('controls', c, 'RFL012', 'control has no requirement_ids');
    const { state, failed, notRun, noTests } = rf.controlState(c);
    if (state === 'failed') add('controls', c, 'RFL020', `verification failed: ${failed.join(', ')}`);
    // A control with no requirements is open, but RFL012 already reports it.
    if (state === 'open' && c.requirement_ids.length > 0) {
      const parts = [];
      if (notRun.length) parts.push('not_run ' + notRun.join(', '));
      if (noTests.length) parts.push('no tests for ' + noTests.join(', '));
      add('controls', c, 'RFL021', 'verification open: ' + (parts.join('; ') || 'no passed tests'));
    }
    if (c.implemented === 'N' && withResidual.has(cid)) {
      add('controls', c, 'RFL022', 'control is not implemented but a hazard that uses it has residual values');
    }
  }
}

// RFL013 and RFL015.
function checkRequirements(rf, add) {
  for (const r of rf.model.requirements) {
    if (!r.req_id) continue;
    if (rf.linkedReqs.has(r.req_id)) {
      if (r.test_ids.length === 0) add('requirements', r, 'RFL013', 'linked requirement has no test_ids');
    } else {
      add('requirements', r, 'RFL015', 'requirement is linked from no control (listed for review)');
    }
  }
}

// RFL014 and RFL023.
function checkTests(rf, add) {
  for (const t of rf.model.tests) {
    if (!t.test_id) continue;
    if (!rf.usedTests.has(t.test_id)) add('tests', t, 'RFL014', 'test is referenced by no requirement (orphan)');
    if (t.result === 'pass') {
      const empty = ['date', 'report_ref'].filter((col) => !t[col]);
      if (empty.length) add('tests', t, 'RFL023', `test is pass but ${empty.join(' and ')} is empty`);
    }
  }
}

// Return { ERROR, WARN, INFO } counts.
function countSeverities(findings) {
  const counts = { ERROR: 0, WARN: 0, INFO: 0 };
  for (const f of findings) counts[f.severity] += 1;
  return counts;
}

// One row per hazard-control-requirement-test path, sorted.
// A hazard with no control, a control with no requirement, or a requirement with
// no test gets one row with blanks. A reference to a missing ID shows 'missing'.
function trace(model, policy) {
  const rf = new RiskFile(model, policy);
  const { controls, requirements, tests } = rf.index;
  const rows = [];
  for (const h of model.hazards) {
    if (!h.hazard_id) continue;
    const base = {
      hazard_id: h.hazard_id,
      initial_region: rf.initialRegion(h) || '',
      residual_region: rf.residualRegion(h) || '',
    };
    const emit = (extra) => {
      rows.push({
        ...base, control_id: '', option: '', control_state: '', req_id: '', test_id: '', result: '', ...extra,
      });
    };
    if (h.control_ids.length === 0) emit({});
    for (const cid of unique(h.control_ids)) {
      const c = controls.get(cid);
      if (!c) {
        emit({ control_id: cid, control_state: 'missing' });
        continue;
      }
      const state = rf.controlState(c).state;
      const ctl = { control_id: cid, option: c.option, control_state: state };
      if (c.requirement_ids.length === 0) emit(ctl);
      for (const rid of unique(c.requirement_ids)) {
        const r = requirements.get(rid);
        const testIds = r ? unique(r.test_ids) : [];
        if (testIds.length === 0) emit({ ...ctl, req_id: rid });
        for (const tid of testIds) {
          const t = tests.get(tid);
          emit({ ...ctl, req_id: rid, test_id: tid, result: t ? t.result : 'missing' });
        }
      }
    }
  }
  rows.sort((a, b) => (
    cmp(a.hazard_id, b.hazard_id) || cmp(a.control_id, b.control_id)
    || cmp(a.req_id, b.req_id) || cmp(a.test_id, b.test_id)
  ));
  return rows.map((r) => Object.fromEntries(TRACE_COLUMNS.map((col) => [col, r[col]])));
}

// Count hazards per region before and after controls, and controls per option.
function summary(model, policy) {
  const rf = new RiskFile(model, policy);
  const initial = { A: 0, R: 0, U: 0 };
  const residual = { A: 0, R: 0, U: 0 };
  for (const h of model.hazards) {
    const init = rf.initialRegion(h);
    if (init) initial[init] += 1;
    const res = rf.residualRegion(h); // only hazards with valid residual values
    if (res) residual[res] += 1;
  }
  const options = { design: 0, protective: 0, information: 0 };
  for (const c of model.controls) if (Object.hasOwn(options, c.option)) options[c.option] += 1;
  return { initial, residual, options };
}

module.exports = {
  lint, trace, summary, countSeverities, controlState: (m, p, c) => new RiskFile(m, p).controlState(c),
  parseLevel, TRACE_COLUMNS, OPTIONS, SEVERITY,
};

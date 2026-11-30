/* VEX IQ Practice Field: VEXcode-style blocks (built on Google Blockly) */
(function () {
'use strict';
const C = {events: '#ffbf00', drive: '#4c97ff', motion: '#4c97ff', looks: '#9966ff', control: '#ffab19', sensing: '#5cb1d6', ops: '#59c059'};
const JS = (window.javascript && javascript.javascriptGenerator) || Blockly.JavaScript;
const ORD = (window.javascript && javascript.Order) || {NONE: JS.ORDER_NONE, ATOMIC: JS.ORDER_ATOMIC, FUNCTION_CALL: JS.ORDER_FUNCTION_CALL};

/* dropdowns that follow the robot setup */
let ROBOT = {motors: [], sensors: []};
const listOf = (arr, empty) => () => { const o = arr().map(x => [x.name, x.name]); return o.length ? o : [[empty, '__none__']]; };
const MOTORS = listOf(() => ROBOT.motors, 'no motors');
const DIST = listOf(() => ROBOT.sensors.filter(s => s.type === 'distance'), 'no distance sensor');
const OPT = listOf(() => ROBOT.sensors.filter(s => s.type === 'optical'), 'no optical sensor');
const BUMP = listOf(() => ROBOT.sensors.filter(s => s.type === 'bumper'), 'no bumper');
const WAIT = [['▶', 'wait'], ["and don't wait", 'nowait']];
const FR = [['forward', 'fwd'], ['reverse', 'rev']], RL = [['right', 'right'], ['left', 'left']];

/* compact block builder: parts are strings (labels) or field/input specs */
function def(type, colour, parts, o) {
  o = o || {};
  Blockly.Blocks[type] = {init() {
    let pending = [];
    const flush = input => { pending.forEach(([f, n]) => input.appendField(f, n)); pending = []; };
    for (const p of parts) {
      if (typeof p === 'string') pending.push([p]);
      else if (p.dd) pending.push([new Blockly.FieldDropdown(p.dd), p.n]);
      else if (p.num || p.text) { const inp = this.appendValueInput(p.num || p.text); flush(inp); }
      else if (p.bool) { const inp = this.appendValueInput(p.bool).setCheck('Boolean'); flush(inp); }
      else if (p.stmt) { if (pending.length) flush(this.appendDummyInput()); this.appendStatementInput(p.stmt); }
    }
    if (pending.length) flush(this.appendDummyInput());
    this.setInputsInline(true);
    this.setColour(colour);
    if (o.out) this.setOutput(true, o.out === 'any' ? null : o.out);
    else if (o.hat) { this.setNextStatement(true); this.hat = 'cap'; }
    else { this.setPreviousStatement(true); if (!o.end) this.setNextStatement(true); }
    if (o.tip) this.setTooltip(o.tip);
  }};
}

/* ---------------- events ---------------- */
def('iq_start', C.events, ['when started'], {hat: true, tip: 'Code under this block runs when you press Run.'});
/* ---------------- drivetrain ---------------- */
def('iq_drive', C.drive, ['drive', {dd: FR, n: 'DIR'}], {tip: 'Start driving and keep going until told to stop.'});
def('iq_drive_for', C.drive, ['drive', {dd: FR, n: 'DIR'}, 'for', {num: 'DIST'}, {dd: [['mm', 'mm'], ['inches', 'in']], n: 'UNITS'}, {dd: WAIT, n: 'WAIT'}]);
def('iq_turn', C.drive, ['turn', {dd: RL, n: 'DIR'}]);
def('iq_turn_for', C.drive, ['turn', {dd: RL, n: 'DIR'}, 'for', {num: 'DEG'}, 'degrees', {dd: WAIT, n: 'WAIT'}]);
def('iq_turn_to_heading', C.drive, ['turn to heading', {num: 'DEG'}, 'degrees', {dd: WAIT, n: 'WAIT'}]);
def('iq_turn_to_rotation', C.drive, ['turn to rotation', {num: 'DEG'}, 'degrees', {dd: WAIT, n: 'WAIT'}]);
def('iq_stop_driving', C.drive, ['stop driving']);
def('iq_set_drive_velocity', C.drive, ['set drive velocity to', {num: 'V'}, '%']);
def('iq_set_turn_velocity', C.drive, ['set turn velocity to', {num: 'V'}, '%']);
def('iq_set_drive_stopping', C.drive, ['set drive stopping to', {dd: [['brake', 'brake'], ['coast', 'coast'], ['hold', 'hold']], n: 'M'}]);
def('iq_set_drive_heading', C.drive, ['set drive heading to', {num: 'DEG'}, 'degrees']);
def('iq_set_drive_rotation', C.drive, ['set drive rotation to', {num: 'DEG'}, 'degrees']);
def('iq_set_drive_timeout', C.drive, ['set drive timeout to', {num: 'S'}, 'seconds']);
/* ---------------- motion (motors) ---------------- */
def('iq_spin', C.motion, ['spin', {dd: MOTORS, n: 'M'}, {dd: FR, n: 'DIR'}]);
def('iq_spin_for', C.motion, ['spin', {dd: MOTORS, n: 'M'}, {dd: FR, n: 'DIR'}, 'for', {num: 'AMT'}, {dd: [['degrees', 'deg'], ['turns', 'turns']], n: 'UNITS'}, {dd: WAIT, n: 'WAIT'}]);
def('iq_spin_to', C.motion, ['spin', {dd: MOTORS, n: 'M'}, 'to position', {num: 'DEG'}, 'degrees', {dd: WAIT, n: 'WAIT'}]);
def('iq_stop_motor', C.motion, ['stop', {dd: MOTORS, n: 'M'}]);
def('iq_set_motor_position', C.motion, ['set', {dd: MOTORS, n: 'M'}, 'position to', {num: 'DEG'}, 'degrees']);
def('iq_set_motor_velocity', C.motion, ['set', {dd: MOTORS, n: 'M'}, 'velocity to', {num: 'V'}, '%']);
/* ---------------- looks (brain screen) ---------------- */
def('iq_print', C.looks, ['print', {text: 'TEXT'}, 'on Brain', {dd: [['▶', 'same'], ['and set cursor to next row', 'nl']], n: 'NL'}]);
def('iq_next_row', C.looks, ['set cursor to next row on Brain']);
def('iq_clear_screen', C.looks, ['clear all rows on Brain']);
/* ---------------- control ---------------- */
def('iq_wait', C.control, ['wait', {num: 'S'}, 'seconds']);
def('iq_repeat', C.control, ['repeat', {num: 'N'}, {stmt: 'DO'}]);
def('iq_forever', C.control, ['forever', {stmt: 'DO'}], {end: true});
def('iq_if', C.control, ['if', {bool: 'COND'}, 'then', {stmt: 'DO'}]);
def('iq_if_else', C.control, ['if', {bool: 'COND'}, 'then', {stmt: 'DO'}, 'else', {stmt: 'ELSE'}]);
def('iq_wait_until', C.control, ['wait until', {bool: 'COND'}]);
def('iq_repeat_until', C.control, ['repeat until', {bool: 'COND'}, {stmt: 'DO'}]);
def('iq_while', C.control, ['while', {bool: 'COND'}, {stmt: 'DO'}]);
def('iq_stop_project', C.control, ['stop project'], {end: true});
/* ---------------- sensing ---------------- */
def('iq_drive_done', C.sensing, ['drive is done?'], {out: 'Boolean'});
def('iq_drive_moving', C.sensing, ['drive is moving?'], {out: 'Boolean'});
def('iq_heading', C.sensing, ['drive heading in degrees'], {out: 'Number'});
def('iq_rotation', C.sensing, ['drive rotation in degrees'], {out: 'Number'});
def('iq_motor_done', C.sensing, [{dd: MOTORS, n: 'M'}, 'is done?'], {out: 'Boolean'});
def('iq_motor_pos', C.sensing, [{dd: MOTORS, n: 'M'}, 'position in degrees'], {out: 'Number'});
def('iq_distance', C.sensing, [{dd: DIST, n: 'S'}, 'distance in', {dd: [['mm', 'mm'], ['inches', 'in']], n: 'UNITS'}], {out: 'Number'});
def('iq_found', C.sensing, [{dd: DIST, n: 'S'}, 'found an object?'], {out: 'Boolean'});
def('iq_optical', C.sensing, [{dd: OPT, n: 'S'}, 'detects', {dd: [['red', 'red'], ['green', 'green'], ['blue', 'blue'], ['yellow', 'yellow']], n: 'COL'}, '?'], {out: 'Boolean'});
def('iq_optical_near', C.sensing, [{dd: OPT, n: 'S'}, 'is near object?'], {out: 'Boolean'});
def('iq_bumper', C.sensing, [{dd: BUMP, n: 'S'}, 'pressed?'], {out: 'Boolean'});
def('iq_timer', C.sensing, ['Brain timer in seconds'], {out: 'Number'});
def('iq_reset_timer', C.sensing, ['reset timer']);
/* ---------------- operators ---------------- */
[['iq_add', '+'], ['iq_sub', '-'], ['iq_mul', '*'], ['iq_div', '/']].forEach(([t, op]) => def(t, C.ops, [{num: 'A'}, op, {num: 'B'}], {out: 'Number'}));
def('iq_random', C.ops, ['pick random', {num: 'A'}, 'to', {num: 'B'}], {out: 'Number'});
[['iq_gt', '>'], ['iq_lt', '<'], ['iq_eq', '=']].forEach(([t, op]) => def(t, C.ops, [{num: 'A'}, op, {num: 'B'}], {out: 'Boolean'}));
def('iq_and', C.ops, [{bool: 'A'}, 'and', {bool: 'B'}], {out: 'Boolean'});
def('iq_or', C.ops, [{bool: 'A'}, 'or', {bool: 'B'}], {out: 'Boolean'});
def('iq_not', C.ops, ['not', {bool: 'A'}], {out: 'Boolean'});
def('iq_round', C.ops, ['round', {num: 'A'}], {out: 'Number'});
def('iq_math', C.ops, [{dd: [['abs', 'abs'], ['sqrt', 'sqrt'], ['sin', 'sin'], ['cos', 'cos']], n: 'F'}, 'of', {num: 'A'}], {out: 'Number'});

/* ---------------- code generation ---------------- */
const G = {};
const val = (b, n, d) => JS.valueToCode(b, n, ORD.NONE) || (d == null ? '0' : d);
const f = (b, n) => JSON.stringify(b.getFieldValue(n));
const st = (b, n) => JS.statementToCode(b, n);
let loopId = 0;
G.iq_start = () => '';
G.iq_drive = b => `api.drive(${f(b, 'DIR')});\n`;
G.iq_drive_for = b => `await api.driveFor(${f(b, 'DIR')}, ${val(b, 'DIST')}, ${f(b, 'UNITS')}, ${b.getFieldValue('WAIT') === 'wait'});\n`;
G.iq_turn = b => `api.turn(${f(b, 'DIR')});\n`;
G.iq_turn_for = b => `await api.turnFor(${f(b, 'DIR')}, ${val(b, 'DEG')}, ${b.getFieldValue('WAIT') === 'wait'});\n`;
G.iq_turn_to_heading = b => `await api.turnToHeading(${val(b, 'DEG')}, ${b.getFieldValue('WAIT') === 'wait'});\n`;
G.iq_turn_to_rotation = b => `await api.turnToRotation(${val(b, 'DEG')}, ${b.getFieldValue('WAIT') === 'wait'});\n`;
G.iq_stop_driving = () => 'api.stopDriving();\n';
G.iq_set_drive_velocity = b => `api.setDriveVelocity(${val(b, 'V')});\n`;
G.iq_set_turn_velocity = b => `api.setTurnVelocity(${val(b, 'V')});\n`;
G.iq_set_drive_stopping = () => 'api.setDriveStopping();\n';
G.iq_set_drive_heading = b => `api.setDriveHeading(${val(b, 'DEG')});\n`;
G.iq_set_drive_rotation = b => `api.setDriveRotation(${val(b, 'DEG')});\n`;
G.iq_set_drive_timeout = b => `api.setDriveTimeout(${val(b, 'S')});\n`;
G.iq_spin = b => `api.spin(${f(b, 'M')}, ${f(b, 'DIR')});\n`;
G.iq_spin_for = b => `await api.spinFor(${f(b, 'M')}, ${f(b, 'DIR')}, ${val(b, 'AMT')}, ${f(b, 'UNITS')}, ${b.getFieldValue('WAIT') === 'wait'});\n`;
G.iq_spin_to = b => `await api.spinTo(${f(b, 'M')}, ${val(b, 'DEG')}, ${b.getFieldValue('WAIT') === 'wait'});\n`;
G.iq_stop_motor = b => `api.stopMotor(${f(b, 'M')});\n`;
G.iq_set_motor_position = b => `api.setMotorPosition(${f(b, 'M')}, ${val(b, 'DEG')});\n`;
G.iq_set_motor_velocity = b => `api.setMotorVelocity(${f(b, 'M')}, ${val(b, 'V')});\n`;
G.iq_print = b => `api.print(${val(b, 'TEXT', '""')});\n${b.getFieldValue('NL') === 'nl' ? 'api.nextRow();\n' : ''}`;
G.iq_next_row = () => 'api.nextRow();\n';
G.iq_clear_screen = () => 'api.clearScreen();\n';
G.iq_wait = b => `await api.wait(${val(b, 'S')});\n`;
G.iq_repeat = b => { const i = '_r' + (loopId++); return `for (let ${i} = 0, ${i}n = Number(${val(b, 'N')}); ${i} < ${i}n; ${i}++) {\n${st(b, 'DO')}  await api.yield();\n}\n`; };
G.iq_forever = b => `while (true) {\n${st(b, 'DO')}  await api.yield();\n}\n`;
G.iq_if = b => `if (${val(b, 'COND', 'false')}) {\n${st(b, 'DO')}}\n`;
G.iq_if_else = b => `if (${val(b, 'COND', 'false')}) {\n${st(b, 'DO')}} else {\n${st(b, 'ELSE')}}\n`;
G.iq_wait_until = b => `while (!(${val(b, 'COND', 'false')})) { await api.yield(); }\n`;
G.iq_repeat_until = b => `while (!(${val(b, 'COND', 'false')})) {\n${st(b, 'DO')}  await api.yield();\n}\n`;
G.iq_while = b => `while (${val(b, 'COND', 'false')}) {\n${st(b, 'DO')}  await api.yield();\n}\n`;
G.iq_stop_project = () => 'api.stopProject();\n';
const R = (code) => [code, ORD.FUNCTION_CALL || ORD.ATOMIC];
G.iq_drive_done = () => R('api.driveDone()');
G.iq_drive_moving = () => R('api.driveMoving()');
G.iq_heading = () => R('api.heading()');
G.iq_rotation = () => R('api.rotation()');
G.iq_motor_done = b => R(`api.motorDone(${f(b, 'M')})`);
G.iq_motor_pos = b => R(`api.motorPos(${f(b, 'M')})`);
G.iq_distance = b => R(`api.distance(${f(b, 'S')}, ${f(b, 'UNITS')})`);
G.iq_found = b => R(`api.found(${f(b, 'S')})`);
G.iq_optical = b => R(`api.optical(${f(b, 'S')}, ${f(b, 'COL')})`);
G.iq_optical_near = b => R(`api.opticalNear(${f(b, 'S')})`);
G.iq_bumper = b => R(`api.bumper(${f(b, 'S')})`);
G.iq_timer = () => R('api.timer()');
G.iq_reset_timer = () => 'api.resetTimer();\n';
const n2 = (b, n) => `Number(${val(b, n)})`;
G.iq_add = b => R(`(${n2(b, 'A')} + ${n2(b, 'B')})`);
G.iq_sub = b => R(`(${n2(b, 'A')} - ${n2(b, 'B')})`);
G.iq_mul = b => R(`(${n2(b, 'A')} * ${n2(b, 'B')})`);
G.iq_div = b => R(`(${n2(b, 'A')} / ${n2(b, 'B')})`);
G.iq_random = b => R(`api.random(${val(b, 'A')}, ${val(b, 'B')})`);
G.iq_gt = b => R(`(${n2(b, 'A')} > ${n2(b, 'B')})`);
G.iq_lt = b => R(`(${n2(b, 'A')} < ${n2(b, 'B')})`);
G.iq_eq = b => R(`(${val(b, 'A')} == ${val(b, 'B')})`);
G.iq_and = b => R(`(${val(b, 'A', 'false')} && ${val(b, 'B', 'false')})`);
G.iq_or = b => R(`(${val(b, 'A', 'false')} || ${val(b, 'B', 'false')})`);
G.iq_not = b => R(`!(${val(b, 'A', 'false')})`);
G.iq_round = b => R(`Math.round(${n2(b, 'A')})`);
G.iq_math = b => { const fn = b.getFieldValue('F'); return R(fn === 'sin' || fn === 'cos' ? `Math.${fn}(${n2(b, 'A')} * Math.PI / 180)` : `Math.${fn}(${n2(b, 'A')})`); };
for (const k in G) { if (JS.forBlock) JS.forBlock[k] = G[k]; else JS[k] = G[k]; }

/* ---------------- toolbox ---------------- */
const N = (v) => ({shadow: {type: 'math_number', fields: {NUM: v}}});
const T = (v) => ({shadow: {type: 'text', fields: {TEXT: v}}});
const blk = (type, inputs) => Object.assign({kind: 'block', type}, inputs ? {inputs} : {});
const TOOLBOX = {kind: 'categoryToolbox', contents: [
  {kind: 'category', name: 'Drivetrain', colour: C.drive, contents: [
    blk('iq_drive'), blk('iq_drive_for', {DIST: N(200)}), blk('iq_turn'), blk('iq_turn_for', {DEG: N(90)}), blk('iq_turn_to_heading', {DEG: N(90)}), blk('iq_turn_to_rotation', {DEG: N(90)}), blk('iq_stop_driving'),
    blk('iq_set_drive_velocity', {V: N(50)}), blk('iq_set_turn_velocity', {V: N(50)}), blk('iq_set_drive_stopping'), blk('iq_set_drive_heading', {DEG: N(0)}), blk('iq_set_drive_rotation', {DEG: N(0)}), blk('iq_set_drive_timeout', {S: N(1)})]},
  {kind: 'category', name: 'Motion', colour: C.motion, contents: [
    blk('iq_spin'), blk('iq_spin_for', {AMT: N(90)}), blk('iq_spin_to', {DEG: N(90)}), blk('iq_stop_motor'), blk('iq_set_motor_position', {DEG: N(0)}), blk('iq_set_motor_velocity', {V: N(50)})]},
  {kind: 'category', name: 'Looks', colour: C.looks, contents: [blk('iq_print', {TEXT: T('VEXcode')}), blk('iq_next_row'), blk('iq_clear_screen')]},
  {kind: 'category', name: 'Events', colour: C.events, contents: [blk('iq_start')]},
  {kind: 'category', name: 'Control', colour: C.control, contents: [
    blk('iq_wait', {S: N(1)}), blk('iq_repeat', {N: N(10)}), blk('iq_forever'), blk('iq_if'), blk('iq_if_else'), blk('iq_wait_until'), blk('iq_repeat_until'), blk('iq_while'), blk('iq_stop_project')]},
  {kind: 'category', name: 'Sensing', colour: C.sensing, contents: [
    blk('iq_drive_done'), blk('iq_drive_moving'), blk('iq_heading'), blk('iq_rotation'), blk('iq_motor_done'), blk('iq_motor_pos'),
    blk('iq_distance'), blk('iq_found'), blk('iq_optical'), blk('iq_optical_near'), blk('iq_bumper'), blk('iq_timer'), blk('iq_reset_timer')]},
  {kind: 'category', name: 'Operators', colour: C.ops, contents: [
    blk('iq_add', {A: N(0), B: N(0)}), blk('iq_sub', {A: N(0), B: N(0)}), blk('iq_mul', {A: N(0), B: N(0)}), blk('iq_div', {A: N(0), B: N(0)}), blk('iq_random', {A: N(1), B: N(10)}),
    blk('iq_gt', {A: N(0), B: N(50)}), blk('iq_lt', {A: N(0), B: N(50)}), blk('iq_eq', {A: N(0), B: N(50)}), blk('iq_and'), blk('iq_or'), blk('iq_not'), blk('iq_round', {A: N(0)}), blk('iq_math', {A: N(0)})]},
  {kind: 'category', name: 'Variables', colour: '#ff8c1a', custom: 'VARIABLE'}
]};

/* turn the workspace into runnable threads (one per "when started") */
function compile(ws) {
  loopId = 0;
  JS.init(ws);
  const hats = ws.getTopBlocks(true).filter(b => b.type === 'iq_start' && !b.disabled && b.isEnabled());
  const threads = hats.map(h => JS.blockToCode(h));
  const defs = JS.finish('');
  return {count: hats.length, code: `${defs}\nconst __threads = [${threads.map(t => `async () => {\n${t}}`).join(',\n')}];\nawait Promise.all(__threads.map(t => t()));\n`};
}

window.IQBLOCKS = {TOOLBOX, compile, setRobot(cfg) { ROBOT = {motors: cfg.motors || [], sensors: cfg.sensors || []}; }, C};
})();

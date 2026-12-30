import { A, ANKLE_Y as Y, GROUND, P, R, T, bodyLine } from './rig'

/*
 * Bewegungsbibliothek. Jede Übung: Ansicht, Keyframes (Pose, Dauer, Haltezeit,
 * Hinweis, Sprunghöhe), Hanteln, beanspruchte Muskeln (work) und Requisiten.
 * Blickrichtung in der Seitenansicht: nach rechts.
 */

/* ---------- Grundposen ---------- */
const STAND = { hip: [150, 105], lean: 0, head: 0, hN: R(4, 51), hF: R(-2, 51), fN: A(154, Y), fF: A(147, Y), faN: 0, faF: 0 }
const S = (o) => ({ ...STAND, ...o })
const FSTAND = { hip: [150, 104.2], lean: 0, head: 0, hN: R(6, 51), fN: A(159, Y) }
const F = (o) => ({ ...FSTAND, ...o })

const k = (pose, dur, hold = 0, cue, arc) => ({ pose, dur, hold, cue, arc })

/* Liegen auf dem Rücken: Kopf links, Füße rechts */
const LIE_Y = 172
const lying = (o) => ({
  hip: [138, LIE_Y], aim: [90, LIE_Y], headAbs: -90,
  hN: A(150, GROUND - 3), hF: A(146, GROUND - 3),
  fN: A(188, Y), fF: A(184, Y), faN: 0, faF: 0,
  ...o,
})

/* Stütz auf den Händen (Kopf rechts) */
const PU_TOP = bodyLine([212, 127], [100, 174])
const PU_LOW = bodyLine([220, 158], [100, 174])
const plankBase = (line, o) => ({
  hip: line.hip, lean: line.lean, head: 0,
  hN: A(214, GROUND - 3), hF: A(210, GROUND - 3),
  fN: A(100, 174), fF: A(97, 174), faN: 68, faF: 68,
  ...o,
})

const FA_PLANK = bodyLine([206, 152], [92, 173])

const quadruped = (o={}) => ({ hip:[112,139], lean:90, head:-55, hN:A(165,181),hF:A(160,181),fN:A(87,179),fF:A(83,179),faN:90,faF:90,...o })
const warrior = (side) => {
  const x = side === 'Left' ? -1 : 1
  const pose = {hip:[150,128],lean:0,head:12*x,hN:R(53,0),hF:R(-53,0),fN:A(200,179),fF:A(100,179)}
  return {view:'front',work:['thigh','glute'],keys:[k({...pose,hip:[150+12*x,135]},2,4,'Vorderes Knie beugen · ruhig atmen'),k({...pose,hip:[150+12*x,134]},2,4,'Arme lang · Schultern locker')]}
}
const treePose = (side) => {
  const x = side === 'Left' ? -1 : 1
  const pose = {hip:[150,105],lean:0,head:0,hN:A(195,85),hF:R(-15,0),fN:A(x===1?150:159,x===1?179:153),fF:A(x===1?141:150,x===1?153:179)}
  return {view:'front',work:['glute','thigh'],props:{wall:204},keys:[k(pose,2,5,'Am sicheren Halt abstützen · Fuß tief anlegen'),k({...pose,head:2},2,5,'Ruhig atmen · Knie frei lassen')]}
}
const twistPose = (side) => {
 const x = side === 'Left' ? -1 : 1
 const pose = lying({hip:[138,172],hN:A(124,181),hF:A(91,181),fN:A(175,179),fF:A(171,177),headAbs:-90})
 const lowered = {...pose,fN:A(173,179),fF:A(170,179),headAbs:-90+x*3}
 return {view:'side',work:['torso'],props:{mat:true},poles:{knee:[.2,-1]},keys:[k(pose,2,2,'Rückenlage · Knie beugen'),k(lowered,2,6,'Knie zur '+(x<0?'linken':'rechten')+' Seite sinken lassen · ruhig atmen')]}
}
export const MOVES = {
  chairSquat: {view:'side',work:['thigh','glute'],props:{chair:true},keys:[
    k(S({hN:R(9,50),hF:R(5,50)}),2,.3,'Po nach hinten führen'),
    k(S({hip:[126,143],lean:35,head:-12,hN:R(48,12),hF:R(45,15)}),2,.5,'Stuhl berühren · kontrolliert aufstehen')
  ]},
  wallPushup:{view:'side',work:['upper','torso'],props:{wall:222},poles:{elbow:[-1,.4]},keys:[
    k(S({hip:[145,110],lean:20,hN:A(213,82),hF:A(213,86),fN:A(124,Y),fF:A(120,Y)}),2,.3,'Hände an der Wand · Körper gerade'),
    k(S({hip:[155,111],lean:39,hN:A(213,82),hF:A(213,86),fN:A(124,Y),fF:A(120,Y)}),2,.3,'Ellbogen beugen · wegdrücken')
  ]},
  catCow:{view:'side',work:['torso'],props:{mat:true},poles:{knee:[1,1],elbow:[0,-1]},keys:[
    k(quadruped({hip:[112,136],aim:[155,131],head:-32}),3,1,'Einatmen · Rücken sanft öffnen'),
    k(quadruped({hip:[112,133],aim:[155,145],head:22}),3,1,'Ausatmen · Rücken sanft runden')
  ]},
  childPose:{view:'side',work:['torso'],props:{mat:true},poles:{knee:[1,1]},keys:[
    k({hip:[105,157],lean:104,head:8,hN:A(195,181),hF:A(190,181),fN:A(78,179),fF:A(74,179),faN:90,faF:90},2,5,'Hüfte Richtung Fersen · Arme lang'),
    k({hip:[105,158],lean:106,head:8,hN:A(195,181),hF:A(190,181),fN:A(78,179),fF:A(74,179),faN:90,faF:90},2,5,'Ruhig weiteratmen')
  ]},
  warriorLeft:warrior('Left'),warriorRight:warrior('Right'),
  treeLeft:treePose('Left'),treeRight:treePose('Right'),
  birdDog:{view:'side',work:['torso','glute'],props:{mat:true},poles:{knee:[1,1]},keys:[
    k(quadruped(),1.5,.3,'Vierfüßlerstand'),
    k(quadruped({hN:A(207,139),fF:A(40,139),faF:90}),2,1,'Gegenüberliegenden Arm und Bein strecken'),
    k(quadruped(),1.5,.3,'Zurück zur Mitte'),
    k(quadruped({hF:A(207,139),fN:A(40,139),faN:90}),2,1,'Andere Seite')
  ]},
  butterfly:{view:'front',work:['thigh'],props:{mat:true},poles:{knee:[1,0]},keys:[
    k({hip:[150,166],lean:0,legScale:.65,hN:A(158,175),hF:A(142,175),fN:A(154,179),fF:A(146,179)},2,5,'Fußsohlen zusammen · Knie locker'),
    k({hip:[150,166],lean:0,legScale:.65,hN:A(158,175),hF:A(142,175),fN:A(154,179),fF:A(146,179),head:2},2,5,'Nicht nach unten drücken')
  ]},
  supineTwistLeft:twistPose('Left'),supineTwistRight:twistPose('Right'),

  /* ---------------- Beine ---------------- */
  squat: {
    view: 'side', work: ['thigh', 'glute'],
    keys: [
      k(S({ hN: R(6, 50), hF: R(2, 50) }), 1.8, 0.5, 'Runter · einatmen'),
      k(S({ hip: [126, 141], lean: 40, head: -16, hN: R(50, 6), hF: R(47, 9) }), 1.2, 0.25, 'Hoch · ausatmen'),
    ],
  },
  gobletSquat: {
    view:'side', work:['thigh','glute'], bell:'para', bellHands:'shared', poles:{elbow:[0,1]},
    keys:[
      k(S({hN:T(19,5),hF:T(18,5)}),1.8,.4,'Hantel vor der Brust · Knie beugen'),
      k(S({hip:[131,138],lean:27,head:-10,hN:T(19,5),hF:T(18,5)}),1.3,.3,'Über beide Füße aufrichten')
    ],
  },
  reverseLunge: {
    view:'side', work:['thigh','glute'],
    keys:[
      k(S({hip:[167,105],fN:A(170,Y),fF:A(164,Y)}),.65,.35,'Einen Fuß zurücksetzen'),
      k(S({hip:[153,118],fN:A(170,Y),fF:A(107,172),faF:55}),1,.15,'Hinteres Knie absenken'),
      k(S({hip:[135,142],fN:A(170,Y),fF:A(107,172),faF:55}),1,.2,'Mit dem vorderen Bein hochdrücken'),
      k(S({hip:[153,118],fN:A(170,Y),fF:A(107,172),faF:55}),.65,0,'Füße zusammenführen')
    ],
  },
  lightSquat: {
    view: 'side', work: ['thigh', 'glute'],
    keys: [
      k(S({ hN: R(6, 50), hF: R(2, 50) }), 1.6, 0.4, 'Runter · einatmen'),
      k(S({ hip: [138, 126], lean: 22, head: -8, hN: R(44, 20), hF: R(41, 22) }), 1.1, 0.2, 'Hoch · ausatmen'),
    ],
  },
  lunge: {
    view: 'side', work: ['thigh', 'glute'], bell: 'end',
    keys: [
      k(S({ hip: [146, 113], lean: 3, fN: A(180, Y), fF: A(112, 175), faF: 42, hN: R(3, 52), hF: R(-1, 52) }), 1.8, 0.4, 'Runter · einatmen'),
      k(S({ hip: [141, 142], lean: 4, fN: A(180, Y), fF: A(112, 175), faF: 42, hN: R(3, 52), hF: R(-1, 52) }), 1.2, 0.25, 'Hoch · ausatmen'),
    ],
  },
  calfRaise: {
    view: 'side', work: ['shin'],
    keys: [
      // Keep the toes on the ground while the ankles/heels travel upward.
      k(S({ hip: [150, 105], fN: A(154, Y), fF: A(147, Y), faN: 22, faF: 22 }), 1.25, 0.25, 'Fersen langsam heben'),
      k(S({ hip: [150, 98], fN: A(154, Y - 7), fF: A(147, Y - 7), faN: 65, faF: 65 }), 1.35, 0.4, 'Oben kurz halten · langsam absenken'),
    ],
  },
  romanianDeadlift: {
    view: 'side', work: ['thigh', 'glute'], bell: 'end',
    keys: [
      k(S({ hip: [150, 105], hN: R(4, 51), hF: R(1, 51) }), 1.4, 0.2, 'Po nach hinten · Rücken neutral'),
      k(S({ hip: [125, 111], lean: 57, head: -10, hN: R(1, 53), hF: R(-2, 53) }), 1.6, 0.35, 'Mit der Hüfte aufrichten'),
    ],
  },
  wallSit: {
    view: 'side', work: ['thigh'], props: { wall: 104 },
    keys: [
      k(S({ hip: [122, 141], lean: 0, fN: A(162, Y), fF: A(158, Y), hN: A(150, 136), hF: A(146, 137) }), 2.4, 0.2, 'Halten · ruhig atmen'),
      k(S({ hip: [122, 139], lean: 0, fN: A(162, Y), fF: A(158, Y), hN: A(150, 134), hF: A(146, 135) }), 2.4, 0.2, 'Halten · ruhig atmen'),
    ],
  },
  bridge: {
    view: 'side', work: ['glute', 'thigh'], props: { mat: true }, poles: { knee: [0.2, -1] },
    keys: [
      k(lying({ hip: [134, LIE_Y] }), 1.1, 0.3, 'Hoch · ausatmen'),
      k(lying({ hip: [126, 146], aim: [90, LIE_Y] }), 1.6, 0.8, 'Langsam ablegen'),
    ],
  },
  sideLegRaise: {
    view: 'front', cx: 150, work: ['thigh', 'glute'], props: { mat: true }, torsoWidth: 21,
    poles: { knee: [0, -1], elbow: [1, -1] },
    keys: [
      k({ hip: [166, 168], lean: -84, head: -12, hN: A(126, GROUND - 3), hF: A(62, GROUND - 4), fN: P(8, 74), fF: A(238, Y) }, 1.0, 0.3, 'Bein heben · ausatmen'),
      k({ hip: [166, 168], lean: -84, head: -12, hN: A(126, GROUND - 3), hF: A(62, GROUND - 4), fN: P(-30, 74), fF: A(238, Y) }, 1.4, 0.3, 'Senken · einatmen'),
    ],
  },

  /* ---------------- Oberkörper ---------------- */
  row: {
    view: 'side', work: ['torso', 'upper'], bell: 'end', poles: { elbow: [-0.6, -1] },
    keys: [
      k(S({ hip: [136, 111], lean: 62, head: -6, fN: A(160, Y), fF: A(155, Y), hN: R(3, 52), hF: R(-1, 52) }), 1.0, 0.25, 'Ziehen · ausatmen'),
      k(S({ hip: [136, 111], lean: 62, head: -6, fN: A(160, Y), fF: A(155, Y), hN: R(-20, 20), hF: R(-23, 21) }), 1.6, 0.45, 'Absenken · einatmen'),
    ],
  },
  rowOneArm: {
    view: 'side', work: ['torso', 'upper'], bell: 'end', bellHands: 'N',
    poles: { elbow: [-0.6, -1] },
    keys: [
      k(S({ hip: [134, 116], lean: 59, head: -8, fN: A(105, Y), fF: A(170, Y), hN: R(1, 52), hF: A(161, 133) }), 1.0, 0.25, 'Am Oberschenkel abstützen · zur Hüfte ziehen'),
      k(S({ hip: [134, 116], lean: 59, head: -8, fN: A(105, Y), fF: A(170, Y), hN: R(-20, 20), hF: A(161, 133) }), 1.6, 0.45, 'Absenken · einatmen'),
    ],
  },
  curl: {
    view: 'side', drive: 'curl', work: ['upper'], bell: 'end', poles: { elbow: [-1, 0.35] },
    keys: [
      k(S({ curlAngle: 76 }), 1.1, 0.35, 'Hoch · ausatmen'),
      k(S({ curlAngle: -55 }), 1.8, 0.3, 'Runter · einatmen'),
    ],
  },
  hammer: {
    view: 'side', drive: 'curl', work: ['upper', 'fore'], bell: 'perp', poles: { elbow: [-1, 0.35] },
    keys: [
      k(S({ curlAngle: 76 }), 1.1, 0.35, 'Hoch · ausatmen'),
      k(S({ curlAngle: -55 }), 1.8, 0.3, 'Runter · einatmen'),
    ],
  },
  reverseCurl: {
    view: 'side', drive: 'curl', work: ['fore', 'upper'], bell: 'end', poles: { elbow: [-1, 0.35] },
    keys: [
      k(S({ curlAngle: 76 }), 1.2, 0.3, 'Obergriff · kontrolliert anheben'),
      k(S({ curlAngle: -55 }), 1.7, 0.3, 'Langsam senken'),
    ],
  },
  wristCurl: {
    view: 'side', drive: 'wrist', props: {chair:true}, work: ['fore'], bell: 'end',
    keys: [
      k(S({hip:[117,138],lean:29,fN:A(155,Y),fF:A(151,Y),hN:R(27,28),hF:R(27,28),wrist:45}), 1.1, 0.35, 'Unterarme abstützen · Handgelenke beugen'),
      k(S({hip:[117,138],lean:29,fN:A(155,Y),fF:A(151,Y),hN:R(27,28),hF:R(27,28),wrist:-40}), 1.7, 0.4, 'Langsam zurück'),
    ],
  },
  tricepsOverhead: {
    view: 'side', work: ['upper'], bell: 'para', bellHands: 'shared', poles: { elbow: [0.25, -1] },
    keys: [
      k(S({ hN: R(-24, -12), hF: R(-26, -11) }), 1.2, 0.3, 'Strecken · ausatmen'),
      k(S({ hN: R(-5, -53), hF: R(-7, -53) }), 1.7, 0.4, 'Beugen · einatmen'),
    ],
  },
  press: {
    view: 'front', work: ['upper'], bell: 'perp', poles: { elbow: [1, 0.9] },
    keys: [
      k(F({ hN: R(19, -4) }), 1.1, 0.35, 'Drücken · ausatmen'),
      k(F({ hN: R(7, -52) }), 1.7, 0.35, 'Senken · einatmen'),
    ],
  },
  lateral: {
    view: 'front', work: ['upper'], bell: 'end', poles: { elbow: [0, 1] },
    keys: [
      k(F({ hN: P(80, 53.6) }), 1.2, 0.3, 'Heben · ausatmen'),
      k(F({ hN: P(4, 53.6) }), 1.7, 0.4, 'Senken · einatmen'),
    ],
  },
  pushup: {
    view: 'side', work: ['upper', 'torso'], props: { mat: true }, poles: { elbow: [-1, -0.4] },
    keys: [
      k(plankBase(PU_TOP), 1.7, 0.3, 'Senken · einatmen'),
      k(plankBase(PU_LOW), 1.1, 0.2, 'Drücken · ausatmen'),
    ],
  },
  closePress: {
    view:'side', work:['upper','torso'], bell:'para', props:{mat:true},
    poles:{elbow:[1,1],knee:[0.2,-1]},
    keys:[
      k(lying({hip:[134,LIE_Y],hN:R(27,-25),hF:R(25,-26)}),1.2,.35,'Ellbogen eng · Hanteln hochdrücken'),
      k(lying({hip:[134,LIE_Y],hN:R(4,-53),hF:R(2,-53)}),1.8,.35,'Eng halten · langsam senken'),
    ],
  },
  floorPress: {
    view: 'side', work: ['upper', 'torso'], bell: 'end', props: { mat: true },
    poles: { elbow: [0.2, 1], knee: [0.2, -1] },
    keys: [
      k(lying({ hip: [134, LIE_Y], hN: R(3, -19), hF: R(0, -18), upperScale: 0.3 }), 1.1, 0.3, 'Drücken · ausatmen'),
      k(lying({ hip: [134, LIE_Y], hN: R(2, -53), hF: R(-1, -53), upperScale: 1 }), 1.7, 0.35, 'Senken · einatmen'),
    ],
  },

  reverseFly: {
    view:'front', work:['upper','torso'], bell:'end', poles:{elbow:[0,1]},
    keys:[
      k(F({hip:[150,106],torsoScale:.76,head:0,hN:P(83,53)}),1.6,.3,'Hüfte beugen · Arme locker hängen lassen'),
      k(F({hip:[150,106],torsoScale:.76,head:0,hN:P(5,53)}),1.6,.4,'Arme seitlich öffnen · langsam absenken')
    ],
  },
  pullover: {
    view:'side', work:['upper','torso'], bell:'para', bellHands:'shared', props:{mat:true}, poles:{elbow:[1,-1],knee:[.2,-1]},
    keys:[
      k(lying({hN:P(-90,52),hF:P(-90,52)}),1.8,.3,'Hantel über der Brust · Ellbogen leicht gebeugt'),
      k(lying({hN:P(-164,52),hF:P(-164,52)}),1.8,.3,'Richtung Kopf senken · nur schmerzfrei')
    ],
  },
  declinePushup: {
    view:'side', work:['upper','torso'], props:{mat:true,feetSupport:true}, poles:{elbow:[-1,-.4],knee:[0,1]},
    keys:[
      k(plankBase(bodyLine([219,128],[100,143]),{fN:A(100,143),fF:A(100,143),faN:30,faF:30}),1.7,.3,'Füße erhöht · Körper gerade'),
      k(plankBase(bodyLine([219,158],[100,143]),{fN:A(100,143),fF:A(100,143),faN:30,faF:30}),1.1,.2,'Kontrolliert senken und hochdrücken')
    ],
  },
  weightedCrunch: {
    view:'side', work:['torso'], props:{mat:true}, bell:'para', bellHands:'shared', poles:{knee:[0,-1],elbow:[1,-.6]},
    keys:[
      k(lying({fN:A(183,Y),fF:A(180,Y),hN:T(12,3),hF:T(10,3)}),1.5,.2,'Hantel vor der Brust · Knie gebeugt'),
      k(lying({aim:[99,148],headAbs:-60,fN:A(183,Y),fF:A(180,Y),hN:T(12,3),hF:T(10,3)}),1.7,.5,'Schulterblätter anheben · ausatmen')
    ],
  },

  /* ---------------- Core ---------------- */
  plank: {
    view: 'side', work: ['torso'], props: { mat: true }, poles: { elbow: [-0.3, 1] },
    keys: [
      k({ hip: FA_PLANK.hip, lean: FA_PLANK.lean, head: 0, hN: A(232, GROUND - 3), hF: A(228, GROUND - 3), fN: A(92, 173), fF: A(89, 173), faN: 70, faF: 70 }, 2.2, 0.3, 'Halten · ruhig atmen'),
      k({ hip: [FA_PLANK.hip[0], FA_PLANK.hip[1] - 2], lean: FA_PLANK.lean + 1.2, head: 0, hN: A(232, GROUND - 3), hF: A(228, GROUND - 3), fN: A(92, 173), fF: A(89, 173), faN: 70, faF: 70 }, 2.2, 0.3, 'Halten · ruhig atmen'),
    ],
  },
  sidePlank: {
    view: 'front', work: ['torso'], props: { mat: true },
    poles: { elbow: [-1, 1], knee: [0, 1] },
    keys: [
      k({ hip: [150, 152], lean: 75, head: -8, hN: A(222, GROUND - 3), hF: R(-6, -52), fN: A(80, 177), fF: A(80, 168) }, 1.6, 0.6, 'Hüfte heben'),
      k({ hip: [150, 145], lean: 72, head: -8, hN: A(222, GROUND - 3), hF: R(-6, -52), fN: A(80, 177), fF: A(80, 168) }, 1.6, 1.0, 'Halten · ruhig atmen'),
    ],
  },
  mountainClimber: {
    view: 'side', work: ['torso', 'thigh'], props: { mat: true }, poles: { knee: [1, 0.7] },
    keys: [
      k(plankBase(PU_TOP, { fN: A(156, 172), faN: 45 }), 0.3, 0.05, 'Knie im Wechsel zur Brust'),
      k(plankBase(PU_TOP, { fF: A(153, 172), faF: 45 }), 0.3, 0.05, 'Knie im Wechsel zur Brust'),
    ],
  },
  legRaise: {
    view: 'side', work: ['torso', 'thigh'], props: { mat: true },
    keys: [
      k(lying({ hip: [138, LIE_Y], fN: P(-10, 74.6), fF: P(-12, 74.6), faN: -20, faF: -20 }), 1.4, 0.3, 'Heben · ausatmen'),
      k(lying({ hip: [138, LIE_Y], fN: P(-86, 74.6), fF: P(-88, 74.6), faN: -100, faF: -100 }), 1.9, 0.2, 'Langsam senken'),
    ],
  },
  crunch: {
    view:'side', work:['torso'], props:{mat:true}, poles:{knee:[0,-1],elbow:[1,-.6]},
    keys:[
      k(lying({fN:A(183,Y),fF:A(180,Y),hN:T(12,3),hF:T(10,3)}),1.5,.2,'Rückenlage · Knie gebeugt'),
      k(lying({aim:[99,148],headAbs:-60,fN:A(183,Y),fF:A(180,Y),hN:T(12,3),hF:T(10,3)}),1.7,.5,'Schulterblätter anheben · ausatmen')
    ],
  },
  deadBug: {
    view:'side',work:['torso'],props:{mat:true},poles:{knee:[-1,-1],elbow:[1,-1]},
    keys:[
      k(lying({hN:P(-88,53),hF:P(-92,53),fN:A(175,134),fF:A(173,134)}),1.6,.25,'Arm und Gegenbein strecken'),
      k(lying({hN:P(-164,53),hF:P(-92,53),fN:A(175,134),fF:A(210,155)}),1.4,.35,'Zurück zur Mitte'),
      k(lying({hN:P(-88,53),hF:P(-92,53),fN:A(175,134),fF:A(173,134)}),1.6,.25,'Seite wechseln'),
      k(lying({hN:P(-88,53),hF:P(-164,53),fN:A(210,155),fF:A(173,134)}),1.4,.35,'Rumpf ruhig halten')
    ],
  },
  reverseCrunch: {
    view:'side',work:['torso'],props:{mat:true},poles:{knee:[-1,-1]},
    keys:[
      k(lying({fN:A(176,139),fF:A(173,139),faN:-15,faF:-15}),1.5,.3,'Knie gebeugt · Bauch anspannen'),
      k(lying({hip:[132,163],aim:[90,172],fN:A(149,120),fF:A(146,120),faN:-30,faF:-30}),1.8,.4,'Becken einrollen · langsam absenken')
    ],
  },
  bicycleCrunch: {
    view: 'side', work: ['torso'], props: { mat: true }, poles: { knee: [-1, -1], elbow: [1, -0.6] },
    keys: [
      k(lying({ hip: [140, LIE_Y], aim: [98, 150], headAbs: -66, hN: T(10, -12), hF: T(7, -12), fN: A(160, 132), fF: A(210, 147), faN: -10, faF: -20 }), 0.65, 0.15, 'Ellbogen zum Knie'),
      k(lying({ hip: [140, LIE_Y], aim: [98, 150], headAbs: -66, hN: T(10, -12), hF: T(7, -12), fF: A(157, 132), fN: A(210, 147), faF: -10, faN: -20 }), 0.65, 0.15, 'Seite wechseln'),
    ],
  },
  russianTwist: {
    view: 'front', work: ['torso'], props: { mat: true }, twist: true,
    poles: { knee: [1, -1], elbow: [1, 0] },
    keys: [
      k({ hip: [150, 168], lean: -20, torsoScale: 0.82, legScale: 0.76, head: 8, hN: A(108, 165), hF: A(110, 167), fN: A(179, 176), fF: A(121, 176) }, 0.75, 0.15, 'Drehen · ausatmen'),
      k({ hip: [150, 168], lean: 20, torsoScale: 0.82, legScale: 0.76, head: -8, hN: A(190, 167), hF: A(192, 165), fN: A(179, 176), fF: A(121, 176) }, 0.75, 0.15, 'Drehen · ausatmen'),
    ],
  },

  /* ---------------- Aufwärmen & Cardio ---------------- */
  march: {
    view: 'side', cue: 'Locker marschieren',
    keys: [
      k(S({ fN: A(162, 150), faN: 22, hN: R(-16, 48), hF: R(16, 48) }), 0.42),
      k(S({}), 0.42),
      k(S({ fF: A(156, 150), faF: 22, hN: R(16, 48), hF: R(-16, 48) }), 0.42),
      k(S({}), 0.42),
    ],
  },
  highKnees: {
    view: 'side', cue: 'Knie bis Hüfthöhe', work: ['thigh'],
    keys: [
      k(S({ fN: A(168, 128), faN: 30, hN: R(-18, 46), hF: R(22, 30) }), 0.32, 0, undefined, 3),
      k(S({}), 0.32),
      k(S({ fF: A(164, 128), faF: 30, hN: R(22, 30), hF: R(-18, 46) }), 0.32, 0, undefined, 3),
      k(S({}), 0.32),
    ],
  },
  highKneesOne: {
    view: 'side', cue: 'Knie bis Hüfthöhe', work: ['thigh'],
    keys: [
      k(S({ fN: A(168, 128), faN: 30, hN: R(-18, 46), hF: R(22, 30) }), 0.45, 0.1),
      k(S({}), 0.45, 0.1),
    ],
  },
  buttKicks: {
    view: 'side', cue: 'Ferse zum Po', work: ['shin'], poles: { knee: [0.3, 1] },
    keys: [
      k(S({ fN: A(124, 122), faN: 82, hN: R(16, 44), hF: R(-14, 46) }), 0.34),
      k(S({}), 0.34),
      k(S({ fF: A(121, 122), faF: 82, hN: R(-14, 46), hF: R(16, 44) }), 0.34),
      k(S({}), 0.34),
    ],
  },
  buttKicksOne: {
    view: 'side', cue: 'Ferse zum Po', work: ['shin'], poles: { knee: [0.3, 1] },
    keys: [
      k(S({ fN: A(124, 122), faN: 82, hN: R(16, 44), hF: R(-14, 46) }), 0.45, 0.1),
      k(S({}), 0.45, 0.1),
    ],
  },
  jumpingJack: {
    view: 'front', poles: { elbow: [0, 1] }, cue: 'Locker im Rhythmus',
    keys: [
      k(F({ hN: P(82, 53.8), fN: A(157, Y) }), 0.34, 0.04, undefined, 9),
      k(F({ hip: [150, 109], hN: P(-62, 53.8), fN: A(181, Y) }), 0.34, 0.04, undefined, 9),
    ],
  },
  armCircles: {
    view: 'front', cue: 'Große, weiche Kreise', work: ['upper'], linear: true, drive: 'armCircles',
    keys: [k(F({ hN: R(52, 0) }), 1.6)],
  },
  armCirclesReverse: {
    view: 'front', cue: 'Große, weiche Kreise', work: ['upper'], linear: true, drive: 'armCirclesReverse',
    keys: [k(F({ hN: R(52, 0) }), 1.6)],
  },
  jumpRope: {
    view: 'side', cue: 'Leicht auf den Ballen', props: { rope: true },
    keys: [
      k(S({ hN: R(14, 40), hF: R(10, 41), faN: 0, faF: 0 }), 0.36, 0, undefined, 8),
    ],
    linear: true,
  },
  jumpRopeAir: {
    view: 'side', cue: 'Leicht auf den Ballen', drive: 'ropeHands',
    keys: [
      k(S({ hN: R(14, 40), hF: R(10, 41) }), 0.36, 0, undefined, 8),
    ],
    linear: true,
  },
  walk: {
    view: 'side', cue: 'Gleichmäßig gehen', linear: true, props: { treadmill: true },
    keys: [
      k(S({ hip: [150, 108], fN: A(174, Y), faN: -8, fF: A(126, 176), faF: 32, hN: R(-16, 49), hF: R(16, 49) }), 0.42),
      k(S({ hip: [150, 104], fN: A(150, Y), faN: 0, fF: A(156, 166), faF: 12, hN: R(0, 52), hF: R(0, 52) }), 0.42),
      k(S({ hip: [150, 108], fN: A(126, 176), faN: 32, fF: A(174, Y), faF: -8, hN: R(16, 49), hF: R(-16, 49) }), 0.42),
      k(S({ hip: [150, 104], fN: A(156, 166), faN: 12, fF: A(150, Y), faF: 0, hN: R(0, 52), hF: R(0, 52) }), 0.42),
    ],
  },
  bike: {
    view: 'side', cue: 'Gleichmäßig treten', work: ['thigh'], linear: true, drive: 'pedal',
    props: { bike: true }, poles: { knee: [1, -0.4], elbow: [0, 1] },
    keys: [k({ hip: [132, 106], lean: 28, head: -14, hN: A(194, 90), hF: A(190, 92), fN: A(160, 160), fF: A(160, 160), faN: 8, faF: 8 }, 1.1)],
  },
  hulaHoop: {
    view: 'front', cue: 'Hüfte kreisen lassen', work: ['torso'], linear: true, drive: 'hula',
    props: { hoop: true }, poles: { elbow: [1, -0.2] },
    keys: [k(F({ hN: R(20, -32), fN: A(166, Y) }), 0.9)],
  },
  breathe: {
    view: 'front', poles: { elbow: [0, 1] }, work: [],
    keys: [
      k(F({ hN: P(82, 53.8) }), 4.0, 1.0, 'Einatmen'),
      k(F({ hip: [150, 104.5], hN: P(-62, 53.8) }), 4.0, 1.0, 'Ausatmen'),
    ],
  },
  stretch: {
    view: 'front', work: ['torso'],
    keys: [
      k(F({ hN: T(8, -53) }), 2.2, 0.6, 'Zur Seite neigen'),
      k(F({ lean: -18, hN: T(8, -53) }), 2.2, 1.4, 'Zurück zur Mitte'),
      k(F({ hN: T(8, -53) }), 2.2, 0.6, 'Andere Seite'),
      k(F({ lean: 18, hN: T(8, -53) }), 2.2, 1.4, 'Zurück zur Mitte'),
    ],
  },
}

/* ---------- Übungsname → Bewegung ---------- */
const RULES = [
  [/reverse[ -]?flys?|reverse[ -]?flies/i, 'reverseFly'],
  [/pullover/i, 'pullover'],
  [/liegestütz.*erhöhten füßen/i, 'declinePushup'],
  [/crunches.*zusatzgewicht/i, 'weightedCrunch'],
  [/kniebeugen? zum stuhl/i, 'chairSquat'],
  [/wandliegestütz/i, 'wallPushup'],
  [/hampelmann|jumping jack/i, 'jumpingJack'],
  [/seilspringen \(ohne seil\)/i, 'jumpRopeAir'],
  [/seilspring/i, 'jumpRope'],
  [/bergsteiger|mountain/i, 'mountainClimber'],
  [/wandsitz|wall sit/i, 'wallSit'],
  [/goblet squat/i, 'gobletSquat'],
  [/rückwärts-ausfallschritt/i, 'reverseLunge'],
  [/dead bug/i, 'deadBug'],
  [/leichte kniebeuge/i, 'lightSquat'],
  [/kniebeuge|squat/i, 'squat'],
  [/ausfallschritt|lunge/i, 'lunge'],
  [/einarmig.*rudern/i, 'rowOneArm'],
  [/rudern|row/i, 'row'],
  [/hammer/i, 'hammer'],
  // Specific movements must precede generic /curl/ rules.
  [/reverse[ -]?curls?/i, 'reverseCurl'],
  [/wrist[ -]?curls?|handgelenks?curls?|unterarmcurls?/i, 'wristCurl'],
  [/wadenheben|calf[ -]?raise/i, 'calfRaise'],
  [/rumänische[snm]? kreuzheben|romanian deadlift|\brdl\b/i, 'romanianDeadlift'],
  [/bizeps|curl/i, 'curl'],
  [/trizeps.*brustdrück|close[ -]grip floor press/i, 'closePress'],
  [/brustdrück|floor press/i, 'floorPress'],
  [/trizeps/i, 'tricepsOverhead'],
  [/schulterdrück|shoulder press/i, 'press'],
  [/seitheben|lateral/i, 'lateral'],
  [/liegestütz|push.?up/i, 'pushup'],
  [/glute|bridge|beckenheben/i, 'bridge'],
  [/unterarmstütz seitlich|side plank|seitstütz/i, 'sidePlank'],
  [/plank|unterarmstütz/i, 'plank'],
  [/russian|twist/i, 'russianTwist'],
  [/bicycle crunch|fahrradcrunch/i, 'bicycleCrunch'],
  [/reverse[ -]?crunch/i, 'reverseCrunch'],
  [/crunch/i, 'crunch'],
  [/beinheben liegend|seitlich.*bein/i, 'sideLegRaise'],
  [/beinheben|leg raise/i, 'legRaise'],
  [/arme kreisen \(andere/i, 'armCirclesReverse'],
  [/arme kreisen|armkreis/i, 'armCircles'],
  [/knie heben –|knie heben -/i, 'highKneesOne'],
  [/knie heben|high knee/i, 'highKnees'],
  [/ferse zum po –|ferse zum po -/i, 'buttKicksOne'],
  [/ferse zum po|anfersen/i, 'buttKicks'],
  [/hula/i, 'hulaHoop'],
  [/laufband|gehen|walking/i, 'walk'],
  [/hometrainer|ausfahren|cardio finish|fahrrad|bike|radfahren/i, 'bike'],
  [/atmen|breath/i, 'breathe'],
  [/dehnen|stretch|cooldown|cool-down/i, 'stretch'],
  [/marschier|aufwärm|warm-up|warmup|mobilis/i, 'march'],
]

export function moveFor(step) {
  if (step?.move && Object.hasOwn(MOVES, step.move)) return step.move
  const name = step?.name || ''
  for (const [re, key] of RULES) if (re.test(name)) return key
  return null
}

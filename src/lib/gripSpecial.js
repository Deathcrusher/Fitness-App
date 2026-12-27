import { step } from './plansBase'

export const GRIP_SPECIAL_ID = 'rene-grip-special-v1'

const tone = 'Wähle eine Variante nach dem Krafttraining. Starte einmal pro Woche mit leichtem Widerstand. Lass zwei saubere Wiederholungen in Reserve. Bei Schmerzen abbrechen.'
const opening = {
  ...step('upper', 'Finger spreizen mit Band', 'Schlaufen über die Finger legen, Band locker am Handgelenk befestigen. Finger langsam spreizen und kontrolliert zurückführen. Mit der leichtesten Einstellung beginnen.', '2 x 12-15 je Hand'),
  gripCue: 'Finger öffnen und langsam schließen',
}

const fingerTrainer = {
  ...step('upper', 'Fingertrainer mit Federn', 'Je eine Taste pro Finger. Die vier Tasten nacheinander sanft herunterdrücken und wieder lösen. Ein Durchgang über alle vier Finger zählt als eine Wiederholung.', '1 x 6-8 je Hand'),
  gripCue: 'Tasten einzeln von Zeige- bis Kleinfinger drücken',
}

function variant(title, focus, exercise, cue, ...additional) {
  return {
    title, focus, tone,
    steps: [{ ...exercise, gripCue: cue }, ...additional, { ...opening }],
  }
}

export const gripSpecial = {
  id: GRIP_SPECIAL_ID,
  owner: 'rene',
  name: 'Griffkraft Spezial',
  title: 'Griffkraft & Unterarme',
  equipment: 'Funflex Fitness Trainer Set',
  accent: 'green',
  days: [
    variant('Handtrainer', 'Griffkraft & Fingerstrecker',
      step('upper', 'Handtrainer schließen', 'Widerstand niedrig einstellen. Handgelenk gerade halten, Griffe zusammendrücken und langsam öffnen. Beide Handtrainer gleich einstellen.', '2 x 8-12 je Hand'),
      'Griffe schließen und langsam öffnen'),
    variant('Ring & Finger', 'Feinkraft & Fingerstrecker',
      step('upper', 'Griffring zusammendrücken', 'Ring in der Handfläche halten. Mit der leichteren Richtung beginnen und gleichmäßig drücken. Langsam lösen, dann die Hand wechseln.', '1 x 12-15 je Hand'),
      'Ring gleichmäßig zusammendrücken', fingerTrainer),
  ],
}

import jarvisMorning from './assets/jarvis-morning.mp3'
import jarvisRevenue from './assets/jarvis-revenue.mp3'
import jarvisVisitors from './assets/jarvis-visitors.mp3'
import jarvisServers from './assets/jarvis-servers.mp3'
import jarvisAlert from './assets/jarvis-alert.mp3'
import jarvisRolling from './assets/jarvis-rolling.mp3'
import jarvisDone from './assets/jarvis-done.mp3'
import jarvisStuck from './assets/jarvis-stuck.mp3'
import jarvisDetails from './assets/jarvis-details.mp3'
import jarvisStandby from './assets/jarvis-standby.mp3'
import youAsk from './assets/you-ask.mp3'
import youDoit from './assets/you-doit.mp3'
import youAgain from './assets/you-again.mp3'

/**
 * Everything that is said out loud. Each line is an audio file plus its words with their exact times (seconds), so the
 * screen can react on the word, and the loudness of the voice 60 times a second (`level`, and `high` for the sharp
 * sounds) as one base-36 digit per step. Replace the files and the times to give the assistant your own voice.
 */
export interface Word {
  text: string
  at: number
  end: number
  /** A figure the sentence is about: it is highlighted, and its panel answers when it is said. */
  key?: boolean
}
export interface Line {
  src: string
  who: 'jarvis' | 'you'
  seconds: number
  words: Word[]
  level: string
  high: string
}

export const LINES = {
  morning: {
    src: jarvisMorning,
    who: 'jarvis',
    seconds: 1.38,
    words: [
      { text: "Good", at: 0.06, end: 0.14 },
      { text: "morning,", at: 0.22, end: 0.58 },
      { text: "boss.", at: 0.62, end: 1.06 },
    ],
    level: '0048cirwyxvttuxyzzyxwvuspmkihfedccbba9acddegjjjiihfedcbba99887654432221111111000000',
    high: '0000bjiqwtmkjkoqomkjijhhgffgfgfdbba976aabbdedcba98akuxzzyzzywtplheb9754322211110000',
  },
  revenue: {
    src: jarvisRevenue,
    who: 'jarvis',
    seconds: 2.96,
    words: [
      { text: "Revenue", at: 0.06, end: 0.38 },
      { text: "is", at: 0.46, end: 0.54 },
      { text: "up", at: 0.66, end: 0.78 },
      { text: "12%", at: 0.86, end: 1.66, key: true },
      { text: "since", at: 1.74, end: 1.90 },
      { text: "midnight.", at: 1.98, end: 2.64 },
    ],
    level: '07fpvxyzzxussvyyzzyxwvuutstxyxvtqpsvwvtqmjgeca8accbbaagmqqpponmljhfdb9888dggffeeeeeediqvvusqnljhgecbaabccbdfghggedccb9dkprrrpnljhgfeeeddcccbba988777554332221111110000000000000000',
    high: '00247kutqmigfeecbacgikljgdccdgkpwyurpmieb987543kvupliebaabbbba987664335fdbbelpuxyzzzxsrpnlkhfeca8679bhnvyuplifb98dmmifca9addb9755557777777aacca89decb86543221111100000000000000000',
  },
  visitors: {
    src: jarvisVisitors,
    who: 'jarvis',
    seconds: 5.62,
    words: [
      { text: "1,284", at: 0.06, end: 2.06, key: true },
      { text: "people", at: 2.22, end: 2.38 },
      { text: "are", at: 2.46, end: 2.54 },
      { text: "online.", at: 2.98, end: 3.50 },
      { text: "Most", at: 3.58, end: 3.74 },
      { text: "of", at: 3.82, end: 3.90 },
      { text: "them", at: 3.98, end: 4.06 },
      { text: "are", at: 4.14, end: 4.22 },
      { text: "in", at: 4.30, end: 4.38 },
      { text: "Mumbai.", at: 4.70, end: 5.50, key: true },
    ],
    level: '06gpuuutsstuuspmjhglrvxyyxxwvusqonmmpqrqqpnkifefggfejnpoonlkjjijnpponmlklmmlkkorqpmjgebackquutrpmjigffgffecba98afjmnonnnmkifdcbejoqrrqoljhgffeeddddfilpqrsssssrrqqppqqrrrqpomlkjhgfeedcbba97654433222111111000000008hrwyzyyxvtrpnljikmonmkihggggfhjlkjigglrwyyzzzzzzzzzzzzzzyyyzzywuuwxwwvusrpnmljihgedcb98765433222111111000000000000000000000000',
    high: '059gprqnlkigeceegjgfgffhihhfednwyzxsoligeb9754bsxyyuqnkifcbaabbbdccb99hhgmmjfedccba86549nvyzzwsojkuurpmkihgedccb887777754322aaaagmtxvpkfefedddeeddfeca9879cccbbbaacbcccfeedcdeehgggfedcba975433221111000000000000027bkstqnlkjuxzzzvyzxtokheeihggfedba9878cgdbacmrqnmljigfdcbbbbbba87cbefghhhgfeeeddcceeeeca765432211110000000000000000000000000000',
  },
  servers: {
    src: jarvisServers,
    who: 'jarvis',
    seconds: 3.08,
    words: [
      { text: "Servers", at: 0.06, end: 0.38 },
      { text: "are", at: 0.46, end: 0.54 },
      { text: "steady,", at: 0.62, end: 1.14 },
      { text: "at", at: 1.18, end: 1.34 },
      { text: "42", at: 1.46, end: 1.90, key: true },
      { text: "ms.", at: 2.26, end: 2.90, key: true },
    ],
    level: '4afihovxyyxxwvspooqtsrpnmmnnlkjjiiiihfeciorrqpoljhggfedcba9876544322237dhihfedcba99dkqssrqomljjkjihffffeiouwxxwwyzzzzzzzyxvtqomkjiihgfeedcba988888888887777899988654433222111111000000000',
    high: '0iuxzwuuvutsrokfedfihjnqsqnkijuyzzzzysmlkppnmkjgecdghgfecba9754332211368bb8bfecba9987665555jtspnlieblvwtpnmljhfdba988dgffedffeiquuxxsnkigec998887666555436cinppmjfc9754332211110000000000',
  },
  alert: {
    src: jarvisAlert,
    who: 'jarvis',
    seconds: 3.58,
    words: [
      { text: "But", at: 0.06, end: 0.22 },
      { text: "one", at: 0.30, end: 0.38 },
      { text: "deploy", at: 0.46, end: 0.86 },
      { text: "failed", at: 1.02, end: 1.34, key: true },
      { text: "overnight.", at: 1.42, end: 2.30 },
      { text: "Shall", at: 2.34, end: 2.46 },
      { text: "I", at: 2.50, end: 2.54 },
      { text: "roll", at: 2.62, end: 2.70 },
      { text: "it", at: 2.78, end: 2.86 },
      { text: "back?", at: 2.94, end: 3.26 },
    ],
    level: '0005enssqonmllmswyzzzzyyywurrvwvrokhgecbchnsvwwwwvtrponmljhgedcbjqvvuttuvutrqpnmkjkmmmmmljiikmnpruxyzzywuspnljigedcba8765433222111111000000259efjpuvwxyyyyxvttuwxyyyzzzywuqnjgegnsvvvusqomkigeca99875543322211111100000',
    high: '0005blolgeca8668bgjiiggfdb9huxxsmhdcljihgfeeddcbdeggkonrqsxwwtrpmsttvvwyxurporrnkutxxxvtpkhgijihgjjiihhgkoopvvtppvwtpkgc97644322111100000007owyzzyzxxwwvvytniecchhhgecjsrplgca8cehiiikmllkrqnkfchligda86543221111100000',
  },
  rolling: {
    src: jarvisRolling,
    who: 'jarvis',
    seconds: 1.26,
    words: [
      { text: "Rolling", at: 0.06, end: 0.30 },
      { text: "back", at: 0.38, end: 0.54 },
      { text: "now.", at: 0.62, end: 0.94 },
    ],
    level: '0026bjswyzzyyxwwvvutsqootvvutrolhfcbcglnonmkjigfedccba9765443322211111100000',
    high: '000027juwvspmjillligecaasxyxxuqlhdb9aekpomkigedba976655543221111000000000000',
  },
  done: {
    src: jarvisDone,
    who: 'jarvis',
    seconds: 3.78,
    words: [
      { text: "Done.", at: 0.06, end: 0.70 },
      { text: "All", at: 0.78, end: 0.86 },
      { text: "systems", at: 0.94, end: 1.26 },
      { text: "are", at: 1.34, end: 1.42 },
      { text: "green.", at: 1.58, end: 2.14, key: true },
      { text: "Have", at: 2.22, end: 2.30 },
      { text: "a", at: 2.33, end: 2.35 },
      { text: "good", at: 2.38, end: 2.54 },
      { text: "day,", at: 2.62, end: 2.78 },
      { text: "boss.", at: 2.94, end: 3.74 },
    ],
    level: '005iswwvtsqpnkihfecb98655433222111111000002cmuxyzzzzywtqpnmmuxxvtqokihmruttsrpnmpsrqnljjovxyyxwtromkigfedba87654432221111111000000002akqqoouwvspnqwwuspnljikqssrqomkjhfedccccdfhiihgfedcbaa9765443322211111100000000000000000000000',
    high: '000ptsqpmjhfeca9876543322111100000000000000agsvuspliggpwyzzyxxvvyzwqpwvurnliglvyvtrmhecdccbjuyvtspomjheca98654322111100000000000000257djifeeeda9beovsmhdb9imvxxwvsrqplhdba9988887767hqssrqpmjgda86543221111000000000000000000000000',
  },
  stuck: {
    src: jarvisStuck,
    who: 'jarvis',
    seconds: 3.48,
    words: [
      { text: "The", at: 0.04, end: 0.08 },
      { text: "rollback", at: 0.12, end: 0.60 },
      { text: "stopped", at: 0.76, end: 0.92, key: true },
      { text: "at", at: 1.00, end: 1.08 },
      { text: "step", at: 1.16, end: 1.40 },
      { text: "three.", at: 1.48, end: 2.20 },
      { text: "Shall", at: 2.28, end: 2.36 },
      { text: "I", at: 2.44, end: 2.52 },
      { text: "try", at: 2.60, end: 2.68 },
      { text: "again?", at: 2.88, end: 3.16 },
    ],
    level: '004fpuuuuvxyzzzzzzzxurpptvuusqnkhfeeeghiiifejqwvusplifdccceffecbaacgiihgedkpsqpnkhfecba98888778fnswxxwusqomkihgfedb98765433222111111000037bedgnuxyxwvurolkiimruuutsrrqqpmkjntwwwwvtrpnljhgfdcb9865443322211111100',
    high: '0037ffeca99cccbaaaa975557aceedb976cowyzzzyrprpmjgda86556pwsokgcaacltxyyupollkigda8aaa99bcfhhhgda8766eiihhhgggfeddca975433221111000000003bkvyxtqomkjihgdbapwsnjhgeddccchhechinmmmljhgedba9876543221111100000000000',
  },
  details: {
    src: jarvisDetails,
    who: 'jarvis',
    seconds: 4.98,
    words: [
      { text: "Release", at: 0.06, end: 0.38 },
      { text: "2.14", at: 0.46, end: 1.18, key: true },
      { text: "failed", at: 1.34, end: 1.66 },
      { text: "its", at: 1.74, end: 1.82 },
      { text: "health", at: 1.90, end: 2.14 },
      { text: "check.", at: 2.30, end: 2.78 },
      { text: "An", at: 2.82, end: 2.86 },
      { text: "environment", at: 2.94, end: 3.50 },
      { text: "key", at: 3.58, end: 3.74 },
      { text: "is", at: 3.82, end: 3.90 },
      { text: "missing.", at: 3.98, end: 4.94, key: true },
    ],
    level: '04ajswyzywvvvuuutrponmkifehkjjotuutsqoljhgflrttstsrpmjihhgeipvxxxwvvutsrqpomkigfdcbbjqtuuuutttutsqolkkjihecbdfeedccfjnppomligfecaabccehhhggffecba998655433222111111000000005epvxyzzyyyxxwutvxyzzzzzyyyyyxxwwvtrpnljhfdba9999djooonlkjihgfeddeimpttsrqpnmlkjiihgffedcba9875543322211111100000000000000000000',
    high: '00006asxtqnmmnmljktxyzwrliuxzvrpmjgecbbaaa987766654332dsxvrnmopponmkjhecba989aaaa9899deghhhhgfddca889cbb9769lvyupmjhfeca97669bedabsxtoljiggfdcb98dca865432211111000000000004cdjqqpnljheca9aa9889bbbba988777667a987555432hhkkijlkmmkkjigfeiifdba9a9a9fpwyzzwrnkigeca9876543221111100000000000000000000000000',
  },
  standby: {
    src: jarvisStandby,
    who: 'jarvis',
    seconds: 1.32,
    words: [
      { text: "Standing", at: 0.04, end: 0.36 },
      { text: "by.", at: 0.44, end: 1.00 },
    ],
    level: '03689988dijkotvvvvvxyywvtsqpswyxwtromkihfecb98755433222',
    high: '08hptpknmllmsxxtqmktxyvplhdbbfhgfedcbaa9aa9986543221111',
  },
  ask: {
    src: youAsk,
    who: 'you',
    seconds: 2.26,
    words: [
      { text: "Hey", at: 0.06, end: 0.22 },
      { text: "Jarvis,", at: 0.30, end: 0.94 },
      { text: "give", at: 1.10, end: 1.18 },
      { text: "me", at: 1.26, end: 1.34 },
      { text: "an", at: 1.38, end: 1.42 },
      { text: "update.", at: 1.66, end: 1.94 },
    ],
    level: '000000003dmqtxxwtrpqvxyzzzzzxuromkigfdbbaa999998876543322211111102359cdccbbdfhjkklllkjjkllkjheca8778888776544332221111110000000000000000',
    high: '000000025bsxyzyuolrtsqquxurnjfca9865437gmlnoqponlifda8654322111100388cfdb97666cqwxzxsnjjjjheb8754498777766654477765433221111000000000000',
  },
  doit: {
    src: youDoit,
    who: 'you',
    seconds: 0.82,
    words: [
      { text: "Do", at: 0.06, end: 0.14 },
      { text: "it.", at: 0.22, end: 0.50 },
    ],
    level: '02578bhotwyyzyxwvspmjgedba987554332221111110000000',
    high: '00007qwyywtqooprpmkhebalttrnkhfdb97543322111100000',
  },
  again: {
    src: youAgain,
    who: 'you',
    seconds: 1.26,
    words: [
      { text: "Try", at: 0.06, end: 0.22 },
      { text: "again.", at: 0.30, end: 0.94 },
    ],
    level: '000025777cioswyzyyyzyxvspoqtutspnljhgecba87654332221',
    high: '00004chjigddhmqqpqwyzytmkjmttrnjgda86543223221111000',
  },
} satisfies Record<string, Line>

export type LineId = keyof typeof LINES

export interface LyricPreset {
  id: string;
  label: string;
  genre: string;
  lyrics: string;
}

export const LYRIC_PRESETS: LyricPreset[] = [
  {
    id: 'concrete-rain',
    label: 'Concrete Rain',
    genre: 'Internal & Multi-Syllabic',
    lyrics: `[Verse 1]
Concrete rain on the windowpane tonight
Chasing pale shadows in the satellite light
Midnight trains roll heavy down the steel line
Every broken rhythm keeps me waiting on a sign
Cold coffee cooling by the microphone stand
Drawing empty castles in the hourglass sand
Static in the speaker carries midnight motion
Drifting through the alley like a concrete ocean

[Chorus]
Hold the line while the city falls asleep
Counting every promise that we never meant to keep
Through the haze and the amber streetlight glow
Tracing all the places only midnight travelers know`,
  },
  {
    id: 'golden-hour',
    label: 'Paper Lanterns',
    genre: 'Folk Narrative',
    lyrics: `[Verse 1]
Down by the river where the sycamores lean
We traded pocket compasses for places unseen
Your jacket smelled of cedar and the salt of the bay
You swore the morning tide would wash the static away

[Chorus]
Carry the lantern through the cedar and pine
Cross every border on the county line
If winter settles heavy on the valley floor
Leave a quiet candle by the kitchen door`,
  },
  {
    id: 'neon-static',
    label: 'Velvet Horizon',
    genre: 'Synth-Pop Hook',
    lyrics: `[Verse 1]
Silver dashboard glowing in the desert heat
Counting out the pulses to the stereo beat
Every crooked highway is a ribbon of gold
Stories on the radio we already told

[Pre-Chorus]
Turn the dial higher till the frequencies bend
Waiting for the signal that you promised to send

[Chorus]
Run into the static till we fade from sight
Dancing on the wire in the violet light
Nothing left to borrow, nothing left to hide
Riding on the rhythm of the rising tide`,
  },
  {
    id: 'blank',
    label: 'Blank Page',
    genre: 'Freeform',
    lyrics: ``,
  },
];

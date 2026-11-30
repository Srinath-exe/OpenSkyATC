import type { Metadata } from 'next';
import Link from 'next/link';
import { InfoPage } from '../_lib/InfoPage';
import { CONTACT_EMAIL, LEGAL_DATE, MAKER } from '../_lib/site';

export const metadata: Metadata = { title: 'Privacy', description: 'What OpenATC stores, what it sends, and what it does not: no accounts, no ads, no cookies for tracking, nothing sold.', alternates: { canonical: '/privacy' } };

export default function PrivacyPage() {
  return (
    <InfoPage testId="page-privacy" title="Privacy" lead="No account, no ads, no tracking cookies, nothing sold. We count visits on our own server to see what to improve. Your voice is used to understand your call and is not kept, unless you choose to give it to train our speech model.">
      <p>Last changed {LEGAL_DATE}. OpenATC (this site and the OpenATC app) is run by {MAKER}. For anything about your data, use the <Link href="/contact?topic=privacy">contact form</Link> or write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>

      <h2>Your voice</h2>
      <p>The game listens only while you hold the talk key or button, and only after you allow the microphone. You choose in Settings where speech is turned into text:</p>
      <div><table>
        <thead><tr><th>Setting</th><th>Where your voice goes</th><th>Kept?</th></tr></thead>
        <tbody>
          <tr><td>Server (the default until the model is downloaded)</td><td>To the OpenATC server while you speak, encrypted</td><td>No. It is held in memory while it is read, then gone (unless you give your calls for training, below)</td></tr>
          <tr><td>This device (the default once the model is downloaded; it downloads by itself in the background), or the phone app</td><td>Nowhere. The model runs on your device</td><td>No</td></tr>
          <tr><td>Browser</td><td>To your browser’s maker (Chrome sends it to Google), under their policy</td><td>Not by us</td></tr>
        </tbody>
      </table></div>
      <p>You can also play without a microphone and type.</p>

      <h2 id="training">Giving your calls to train the speech model</h2>
      <p>This is <strong>off</strong> unless you turn it on, in Settings, under Voice, and agree. The phone app does not offer it.</p>
      <ul>
        <li><strong>What is sent.</strong> After each call you make with the talk key: the recording, compressed before it leaves your browser (Opus, about 3 kB a second), with what the game understood (the words heard, the command it made, whether that worked), the airport, the kind of recogniser and the game’s version. Only when speech is turned into text on your device or on our server; the browser’s own recogniser keeps no audio for us to send.</li>
        <li><strong>What is not.</strong> No name, account, email or IP address is stored with it. Your browser makes a random id and a secret; we keep the id and a scrambled copy of the secret, so only your browser can see or delete your recordings.</li>
        <li><strong>What it is for.</strong> Only to train ATC-ASR, our speech model, so it understands more voices. Your recordings are never published or shared. The trained model is published openly under CC BY-NC-SA 4.0.</li>
        <li><strong>How long.</strong> Recordings wait on our server until the next training run uses them, and are deleted once it has: the audio, the text and the list of them. Only counts are kept (how many calls, how many minutes, how many people). Anything not used within 90 days is deleted anyway, and a training run must finish within 60 days or its recordings are deleted unused.</li>
        <li><strong>Stopping.</strong> Turn it off at any time, and press <em>Delete my recordings</em> to delete everything from your browser not yet used for training. A model cannot forget what it learned, so recordings already used stay in that model; nothing of yours is kept besides.</li>
      </ul>

      <h2>What stays on your device</h2>
      <p>Settings, scores and shift history, the tutorial’s progress and the downloaded voice models are kept in your browser’s storage, not on our server. Clear them in Settings or by clearing this site’s data in your browser.</p>
      <p>The site sets one kind of cookie of its own, and only if you open the report tool: a random number, so that you can see your own reports again. It is not used to follow you.</p>

      <h2>What reaches our server</h2>
      <ul>
        <li><strong>Page requests.</strong> Like any web server, ours logs your IP address, browser, the page and the time. The logs are deleted after about 14 days.</li>
        <li id="analytics"><strong>Visit counts, on our own server.</strong> Which pages you open, the buttons and links you click (their names, never what you type), how far you scroll, how long you stay, where you came from (the referring site and any campaign tag in the link), your screen size, language, time zone, browser and kind of device, and the country, region and city your IP address points to. In the game: the airport and seat you pick, whether each call was understood (the words only when it was not, to teach the game more ways of saying things) and how long your shift runs. No cookie is set and nothing is stored in your browser for this; we do not keep your IP address. Visits from one browser on one day share a random id that cannot be linked to another day or to you. No other company sees it. Kept for up to 13 months.</li>
        <li><strong>Crash reports, sent by themselves.</strong> When the game breaks: the error, the page, your browser, screen size and language, the last radio lines of your shift, the words speech recognition heard, and two display settings. No audio and no name. They are kept for as long as they help fix bugs.</li>
        <li><strong>Reports you send.</strong> What you write, record, screenshot or say in the report tool, with the same technical details. You see it before it goes. Recordings, pictures and voice notes are deleted after 90 days. We may use an AI service (Google Gemini) to sort reports; please leave private things out of them.</li>
        <li><strong>Contact form.</strong> Your message, and your email address if you give one so we can answer.</li>
      </ul>

      <p>The phone app sends no crash reports and has no report tool; it only loads the map, and the voice models and their updates from our server.</p>

      <h2>Others involved</h2>
      <p>Your browser or app loads some parts straight from other services. They see your IP address, as any site does:</p>
      <ul>
        <li><strong>Mapbox</strong> draws the 3D map, and collects usage data about the map itself. See the <a href="https://www.mapbox.com/legal/privacy" target="_blank" rel="noopener noreferrer">Mapbox privacy policy</a>.</li>
        <li><strong>jsDelivr</strong> and <strong>Hugging Face</strong> deliver the software and models for speech on your device, if you choose it.</li>
      </ul>

      <h2>Your choices</h2>
      <p>You can ask what we hold about you, or to have it deleted, through the <Link href="/contact?topic=privacy">contact form</Link>. As there are no accounts, tell us when you wrote or the report’s number so we can find it. Where the law gives you more rights (in the EU, the UK, India or California, for example), we respect them, and you may complain to your data protection authority.</p>
      <p>We use the server logs, visit counts, crash reports and reports to keep the game running, fix it and improve it (our legitimate interest); the microphone and anything you send us only with your consent, which you can take back at any time.</p>

      <h2>Children</h2>
      <p>OpenATC is for everyone, but it is not aimed at children under 13 and we do not knowingly collect their data. If a child has sent us something, tell us and we will delete it.</p>

      <h2>Changes</h2>
      <p>If this changes, the date at the top changes, and anything important is said on the site first.</p>
    </InfoPage>
  );
}

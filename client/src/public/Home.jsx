import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { HeroArt, ICONS, iconFor } from './art.jsx';
import { BIZ, quietMotion, Site, useEventList, waLink } from './site.jsx';
import { LOOKS } from '../looks.js';

const SERVICES = [
  ['Tents', 'Tents', 'Marquees for 50 to 400+ guests, pagodas, side walls'],
  ['Chairs', 'Chairs & tables', 'Plastic, covered and VIP chairs; banquet tables'],
  ['Decoration', 'Décor', 'Aroos and nikah stages, draping, flowers, lighting'],
  ['Sound', 'Sound & screens', 'PA systems with operator, microphones, TVs'],
  ['Stage', 'Stage & podium', 'Raised podiums and lecterns for speakers'],
  ['Catering', 'Catering', 'Meals, tea and snacks for every guest']
];

export default function Home() {
  const [cat, setCat] = useState(null);
  const { list, set, togglePackage, setLook } = useEventList();
  const [still] = useState(quietMotion);
  useEffect(() => { fetch('/api/public/catalogue').then((r) => r.json()).then(setCat).catch(() => setCat({ items: [], packages: [], gallery: [] })); }, []);
  const main = cat?.gallery?.[0];

  return (
    <Site>
      <section className="hero">
        <img className="shot blurbg" src={main ? `/api/public/photos/${main._id}` : '/media/gg-carpet.jpg'} alt="" />
        <div className="shade" />
        <div className="wrap herogrid">
          <div>
            <span className="tag">Garissa · weddings, nikah, soodonis, corporate and community events</span>
            <h1>Tents, décor and sound for your event, set up and taken down for you</h1>
            <p>Choose a look or build your own list, send us a request, and we call you back with a quote. Your event is our responsibility.</p>
            <div className="acts">
              <Link className="cta" to="/hire">Plan my event</Link>
              <a className="ghost" href="#looks">See our looks</a>
            </div>
          </div>
          <figure className="reel" aria-label="A walk into one of our green and white aroos tents">
            {still
              ? <img src="/media/gg-carpet.jpg" alt="Red carpet into a green and white aroos tent" />
              : <video src="/media/hero.mp4" poster="/media/gg-carpet.jpg" autoPlay muted loop playsInline preload="metadata" />}
          </figure>
        </div>
      </section>

      <section className="trust">
        <div className="wrap">
          <img src="/media/corp-tents.jpg" alt="White tents and seating at the Kenya Science and Engineering Fair, Garissa High School" loading="lazy" />
          <p><b>Trusted for big events.</b> Tents and seating for the 62nd Kenya Science &amp; Engineering Fair at Garissa High School, and for weddings across Garissa every week.</p>
        </div>
      </section>

      <section className="band sand" id="looks">
        <div className="wrap">
          <h2>Choose a look</h2>
          <p className="lead">Real setups by our team. Tap a picture to see it moving. Pick the look you like and we build it for your day, adjusted to your colours and guests.</p>
          <div className="looks">
            {LOOKS.map((l) => (
              <LookCard key={l.id} look={l} chosen={list.look === l.id}
                onChoose={() => {
                  const pack = cat?.packages?.find((p) => p.name === l.pack);
                  if (list.look === l.id) { setLook(''); return; }
                  setLook(l.id);
                  if (l.eventType !== 'Other') set({ eventType: l.eventType });
                  if (pack && !list.packages[pack.id]) togglePackage(pack);
                }} />
            ))}
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2>Everything for the day, from one team</h2>
          <p className="lead">We bring it, set it up the day before, and take it down after. Within Garissa town, delivery and setup are included.</p>
          <div className="svc">
            {SERVICES.map(([key, name, line]) => (
              <Link key={key} to={`/hire?c=${encodeURIComponent(key === 'Chairs' ? 'Chairs' : key)}`}>{ICONS[key]}<b>{name}</b><span>{line}</span></Link>
            ))}
          </div>
        </div>
      </section>

      <section className="band" id="packages">
        <div className="wrap">
          <h2>Packages that make it simple</h2>
          <p className="lead">Pick a package and adjust it, or build your own list. Prices depend on your date, guests and venue, so we quote each event.</p>
          <div className="cards">
            {(cat?.packages || []).map((p) => {
              const chosen = Boolean(list.packages[p.id]);
              return (
                <article key={p.id} className="card2">
                  <div className="pic">{p.photo ? <img src={`/api/public/photos/${p.photo}`} alt="" loading="lazy" /> : iconFor('Package')}</div>
                  <div className="body">
                    <h3>{p.name}</h3>
                    <p>{p.description || `Includes ${p.includes.slice(0, 4).join(', ')}${p.includes.length > 4 ? ' and more' : ''}.`}</p>
                    <div className="row2">
                      <button className={chosen ? 'ghost' : 'cta'} onClick={() => togglePackage(p)}>{chosen ? 'Added ✓' : 'Add to my event'}</button>
                    </div>
                  </div>
                </article>
              );
            })}
            {cat && !cat.packages.length && <p className="mute">Packages coming soon. <Link to="/hire">Choose items instead.</Link></p>}
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <h2>How booking works</h2>
          <div className="steps">
            <div><b>Choose</b><p>Pick your date and guests, then add tents, chairs, décor or a package. We show what's available on your date.</p></div>
            <div><b>Request</b><p>Send your list. We call or WhatsApp you with a full quote.</p></div>
            <div><b>Confirm</b><p>Accept the quote online and pay a 50% deposit by M-Pesa. We hold everything for your day.</p></div>
          </div>
          <div className="types" style={{ marginTop: 26 }}>
            {['Aroos (weddings)', 'Nikah', 'Corporate & workshops', 'Project launches', 'Parties', 'Funerals', 'Community meetings'].map((t) => <span key={t}>{t}</span>)}
          </div>
        </div>
      </section>

      <section className="band sand" id="gallery">
        <div className="wrap">
          <h2>Recent events</h2>
          <p className="lead">More on our <a href={BIZ.tiktok} rel="noopener">TikTok</a>.</p>
          <div className="gallery">
            {(cat?.gallery?.length ? cat.gallery.map((g) => ({ src: `/api/public/photos/${g._id}`, caption: g.caption, credit: g.credit, key: g._id }))
              : LOOKS.flatMap((l) => l.photos.slice(0, 2).map((src) => ({ src, caption: l.name, key: src })))
            ).map((g) => (
              <figure key={g.key}>
                <img src={g.src} alt={g.caption || 'Event setup by Acacia Tents'} loading="lazy" />
                {(g.caption || g.credit) && <figcaption>{g.caption}{g.credit ? ` · Photo: ${g.credit}` : ''}</figcaption>}
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="band" id="contact">
        <div className="wrap contact">
          <div>
            <h2>Talk to us</h2>
            <p className="lead">Call, WhatsApp or visit us near Garissa Library.</p>
            <div className="acts" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <a className="cta" href={waLink('Asc, I have a question about an event.')} rel="noopener">WhatsApp {BIZ.phones[0]}</a>
              <Link className="ghost" to="/hire">Plan my event</Link>
            </div>
          </div>
          <dl>
            <dt>Phone</dt><dd>{BIZ.phones.join(' / ')}</dd>
            <dt>Where</dt><dd>{BIZ.location}</dd>
            <dt>Follow</dt><dd><a href={BIZ.tiktok} rel="noopener">TikTok @acacia.tents.events</a></dd>
          </dl>
        </div>
      </section>
    </Site>
  );
}


function LookCard({ look, chosen, onChoose }) {
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [shot, setShot] = useState(look.poster);
  function toggle() {
    const v = ref.current;
    if (!v) return;
    if (v.paused) { v.play().then(() => setPlaying(true)).catch(() => setPlaying(false)); } else { v.pause(); setPlaying(false); }
  }
  return (
    <article className={`look ${chosen ? 'on' : ''}`}>
      <div className="lookmedia">
        {playing || shot === look.poster
          ? <video ref={ref} src={look.clip} poster={look.poster} muted loop playsInline preload="none" onClick={toggle} onEnded={() => setPlaying(false)} style={{ display: shot === look.poster ? 'block' : 'none' }} />
          : null}
        {shot !== look.poster && <img src={shot} alt={look.name} />}
        {shot === look.poster && <button className="play" onClick={toggle} aria-label={playing ? `Pause ${look.name} video` : `Play ${look.name} video`}>{playing ? '❚❚' : '▶'}</button>}
      </div>
      <div className="thumbs">
        {[look.poster, ...look.photos.filter((p) => p !== look.poster)].slice(0, 4).map((p) => (
          <button key={p} className={shot === p ? 'on' : ''} onClick={() => { ref.current?.pause(); setPlaying(false); setShot(p); }} aria-label={`Show photo of ${look.name}`}><img src={p} alt="" loading="lazy" /></button>
        ))}
      </div>
      <div className="body">
        <h3>{look.name}</h3>
        <p>{look.line}</p>
        <button className={chosen ? 'ghost' : 'cta'} onClick={onChoose}>{chosen ? 'Chosen ✓' : 'I want this look'}</button>
      </div>
    </article>
  );
}

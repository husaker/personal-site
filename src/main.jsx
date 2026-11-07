import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { person, experience, projects, skills, certificates } from './content.js';
import './design-system.css';
import './style.css';
import './portfolio.css';
import ListeningDashboard from './ListeningDashboard.jsx';

function Icon({ name, size = 22, ...props }) {
  const paths = {
    arrow: <path d="M4 12h16m-6-6 6 6-6 6"/>,
    external: <path d="M6 18 18 6M6 6h12v12"/>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/></>,
    linkedin: <><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 10v7m0-10v.1M11 17v-7m0 3a3 3 0 0 1 6 0v4"/></>,
    github: <><path d="M9 19c-4 1-4-2-6-2m12 5v-3.4c0-1 .1-1.4-.5-2 3.1-.4 6.3-1.5 6.3-7A5.3 5.3 0 0 0 19.3 6 4.8 4.8 0 0 0 19.2 2S18 1.6 15 3.5a13.5 13.5 0 0 0-6 0C6 1.6 4.8 2 4.8 2A4.8 4.8 0 0 0 4.7 6a5.3 5.3 0 0 0-1.5 3.6c0 5.5 3.2 6.6 6.3 7-.6.6-.6 1.2-.5 2V22"/></>,
    record: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M6 10a6 6 0 0 1 4-4m4 12a6 6 0 0 0 4-4"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name] || paths.external}</svg>;
}

function AppLink({ href, children, ...props }) {
  function navigate(event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.pushState({}, '', href);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
  return <a href={href} onClick={navigate} {...props}>{children}</a>;
}

function SocialLinks({ compact = false }) {
  const links = [
    { label: 'Email Daniil', short: 'Email', href: `mailto:${person.email}`, icon: 'mail' },
    { label: 'LinkedIn profile', short: 'LinkedIn', href: person.linkedin, icon: 'linkedin' },
    { label: 'GitHub profile', short: 'GitHub', href: person.github, icon: 'github' },
  ];
  return <div className={`social-links ${compact ? 'compact' : ''}`} aria-label="Contact links">{links.map((link, i) => <a key={link.icon} className={`social-link ${i === 0 ? 'primary' : ''}`} href={link.href} aria-label={link.label} title={link.label} {...(i > 0 ? { target: '_blank', rel: 'noreferrer' } : {})}><Icon name={link.icon} size={compact ? 18 : 24}/><span>{link.short}</span></a>)}</div>;
}

function SiteHeader({ pathname }) {
  return <header className="site-header">
    <AppLink href="/" className="site-brand" aria-label="Daniil Dovbii — home"><Icon name="record" size={28}/><span>DANIIL DOVBII<small>PERSONAL RECORDS</small></span></AppLink>
    <nav aria-label="Main navigation"><AppLink href="/projects" aria-current={pathname.startsWith('/projects') || pathname === '/spotify_dashboard' ? 'page' : undefined}>Projects</AppLink><AppLink href="/about" aria-current={pathname === '/about' ? 'page' : undefined}>About & CV</AppLink></nav>
    <SocialLinks compact/>
  </header>;
}

function Grain() {
  return <svg className="paper-grain" aria-hidden="true" width="100%" height="100%"><filter id="paper-grain"><feTurbulence type="fractalNoise" baseFrequency=".82" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#paper-grain)"/></svg>;
}
function Starburst() {
  return <svg viewBox="0 0 100 100" aria-hidden="true"><path d="m50 1 8 29 23-20-10 29 29 11-29 10 10 30-23-20-8 29-9-29-23 20 10-30L0 50l28-11-10-29 23 20Z" fill="currentColor"/></svg>;
}

function VinylLink({ side, title, sub, href, tone }) {
  return <AppLink href={href} className={`vinyl-link ${tone}`} aria-label={`Open ${title}`}><div className="vinyl-disc"><span className="groove-break one"/><span className="groove-break two"/><div className="vinyl-label"><span className="label-catalog">DD RECORDS / {side}</span><strong>{title}</strong><span className="spindle"/><span className="label-sub">{sub}</span><span className="label-arrow"><Icon name="external" size={20}/></span></div></div><div className="vinyl-caption"><span>{side}</span><span>{title}</span><Icon name="arrow" size={17}/></div></AppLink>;
}

function Home() {
  return <main id="content" className="poster-page"><Grain/><div className="poster-inner"><section className="poster-intro"><div className="poster-name"><h1>Data<br/>Scientist</h1></div><div className="poster-bio"><span className="poster-stamp">DATA<br/>& ALL<br/>THAT JAZZ<Starburst/></span><p>{person.intro}</p></div></section><div className="poster-divider"><span>A LITTLE WORK. A LITTLE CURIOSITY.</span><span>PICK A RECORD BELOW ↓</span></div><section className="record-rack" aria-label="Explore the portfolio"><VinylLink href="/projects" side="SIDE A" title="Projects" sub="THE DISCOGRAPHY" tone="orange"/><div className="rack-ornament" aria-hidden="true"><Starburst/><span>33⅓<br/>RPM</span></div><VinylLink href="/about" side="SIDE B" title="About & CV" sub="THE LINER NOTES" tone="cream"/></section></div></main>;
}

function ProjectCover({ project }) {
  return <div className="release-cover" role="img" aria-label={`${project.title} — original cover artwork`}><div className="release-cover-title">{project.coverTitle.map(line => <span key={line}>{line}</span>)}</div><div className="cover-vinyl" aria-hidden="true"><i/></div></div>;
}

function Projects() {
  return <main id="content" className="discography-page"><section className="collection-intro"><h1>Discography<span>.</span></h1></section><section className="release-section"><div className="section-heading"><h2>Things I build for myself.</h2><span>{projects.length} {projects.length === 1 ? 'release' : 'releases'}</span></div><div className="release-grid">{projects.map(project => <AppLink key={project.id} href={project.href} className="release-card"><div className="release-artwork"><ProjectCover project={project}/><span className="release-open"><Icon name="external" size={22}/></span></div><h3>{project.title}</h3><span className="release-meta">{project.meta}</span><p>{project.description}</p></AppLink>)}</div></section></main>;
}

function CompanyCover({ album }) {
  return <div className={`company-cover ${album.color}`} aria-hidden="true"><span>{album.id === 'cian' ? 'CIAN' : 'Deloitte.'}</span><small>{album.id === 'cian' ? 'PRODUCT / ML / EXPERIMENTS' : 'DATA / AUDIT / ANALYSIS'}</small></div>;
}
function ExperienceAlbum({ album }) {
  return <section className="experience-album" id={album.id} aria-labelledby={`album-${album.id}`}>
    <header className="experience-album-header"><CompanyCover album={album}/><div>
      <h3 id={`album-${album.id}`}>{album.company}</h3><p>{album.role}</p>
      <div className="album-meta"><span>{album.dates}</span><i/><span>{album.location}</span></div>
    </div></header>
    <p className="company-description">{album.description}</p>
    <div className="cv-table-head" aria-hidden="true"><span>#</span><span>TRACK / CONTRIBUTION</span><span>OUTCOME / CONTEXT</span></div>
    <ol className="cv-tracks">{album.tracks.map((track, index) => <li key={track.title} className="cv-track">
      <span className="track-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
      <div className="track-body"><strong>{track.title}</strong><p className="track-description">{track.text}</p></div>
      <div className="track-impact"><strong>{track.impact}</strong>{track.qualifier && <small>{track.qualifier}</small>}</div>
    </li>)}</ol>
  </section>;
}

function About() {
  return <main id="content" className="about-page"><section className="artist-hero"><div className="artist-copy"><h1>Daniil Dovbii</h1><div className="artist-role">Product Data Scientist</div><p>Experimentation · Machine learning · Product analytics</p></div></section><div className="cv-content"><div className="cv-toolbar" id="contact"><SocialLinks/></div><p className="cv-intro">I connect product questions with experiments and machine learning. My work spans payment-intent models, marketplace behavior, metrics, and analytics workflows. Outside work, I build tools to explore my own data.</p><nav className="section-jumps" aria-label="CV sections"><a href="#experience">Experience</a><a href="#skills">Skills</a><a href="#education">Education</a><a href="#certificates">Certificates</a></nav><section id="experience" className="experience-section"><div className="section-heading"><h2>Experience</h2></div>{experience.map(album => <ExperienceAlbum album={album} key={album.id}/>)}</section><section id="skills" className="skills-section"><div className="section-heading"><h2>In the mix</h2><span>Skills & tools</span></div><div className="skills-list">{skills.map((skill, index) => <div key={skill.title}><span className="skill-index">0{index + 1}</span><h3>{skill.title}</h3><p>{skill.items}</p></div>)}</div><p className="language-note">Languages: English and Russian — professional proficiency or above.</p></section><section id="education" className="education-section"><div className="section-heading"><h2>The early recordings</h2><span>Education</span></div><div className="education-record"><div className="education-art" aria-hidden="true"><span>B.Eng.</span><i>2020<br/>—2024</i></div><div><span className="eyebrow">MOSCOW POLYTECHNIC UNIVERSITY</span><h3>Robotics & Automation Engineering</h3><p>Bachelor of Engineering · Sep 2020 — Jul 2024</p><span className="education-gpa">GPA 4.96 / 5.00</span></div></div></section><section id="certificates" className="certificates-section"><div className="section-heading"><h2>Bonus tracks</h2><span>Certificates</span></div>{certificates.map((cert, index) => <a key={cert.title} href={cert.href} target="_blank" rel="noreferrer" className="certificate-row"><span className="track-number">0{index + 1}</span><div><strong>{cert.title}</strong><span>{cert.provider}</span></div><span>{cert.date}</span><Icon name="external" size={16}/></a>)}</section></div></main>;
}


function Footer() { return <footer className="site-footer"><span>© 2026 DANIIL DOVBII</span><span>INDEPENDENTLY CURIOUS.</span><a href={`mailto:${person.email}`}>SAY HELLO <Icon name="external" size={12}/></a></footer>; }
function App() {
  const [route, setRoute] = useState(() => ({ pathname: location.pathname.replace(/\/$/, '') || '/', hash: location.hash }));
  useEffect(() => { const update = () => setRoute({ pathname: location.pathname.replace(/\/$/, '') || '/', hash: location.hash }); window.addEventListener('popstate', update); return () => window.removeEventListener('popstate', update); }, []);
  useEffect(() => {
    const project = projects.find(item => item.href === route.pathname);
    const title = route.pathname === '/' ? 'Product Data Scientist' : route.pathname === '/about' ? 'About & CV' : route.pathname === '/projects' ? 'Discography' : project?.title || 'Not found';
    document.title = `Daniil Dovbii — ${title}`;
    if (route.hash) { const target = document.getElementById(decodeURIComponent(route.hash.slice(1))); if (target) target.scrollIntoView({ block: 'start', behavior: 'instant' }); else window.scrollTo(0, 0); }
    else window.scrollTo(0, 0);
  }, [route]);
  return <div className="record-site"><a className="skip-link" href="#content">Skip to content</a><SiteHeader pathname={route.pathname}/>{route.pathname === '/' ? <Home/> : route.pathname === '/projects' ? <Projects/> : route.pathname === '/about' ? <About/> : route.pathname === '/spotify_dashboard' ? <ListeningDashboard/> : <main id="content" className="not-found"><span className="eyebrow">404 / NO RECORD FOUND</span><h1>This side is blank.</h1><AppLink href="/" className="text-link">Back to the record store <Icon name="arrow"/></AppLink></main>}<Footer/></div>;
}
createRoot(document.getElementById('root')).render(<App/>);

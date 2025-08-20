import React, { useState, useEffect } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useNavigate,
  useParams,
} from 'react-router-dom';

function validateUrl(url) {
  return /^https?:\/\/.+\..+/.test(url);
}

function getExpiryDate(minutes) {
  const date = new Date();
  date.setMinutes(date.getMinutes() + Number(minutes));
  return date;
}

function randomCode(length = 5) {
  return Math.random().toString(36).substring(2, 2 + length);
}

function Home() {
  const [inputs, setInputs] = useState([{ url: '', validity: '', shortcode: '' }]);
  const [error, setError] = useState('');
  const [links, setLinks] = useState(() => {
    const saved = localStorage.getItem('shortenedLinks');
    return saved ? JSON.parse(saved) : [];
  });
  const [showStats, setShowStats] = useState(false);

  useEffect(() => {
    localStorage.setItem('shortenedLinks', JSON.stringify(links));
  }, [links]);

  const updateInput = (index, field, value) => {
    const newInputs = [...inputs];
    newInputs[index][field] = value;
    setInputs(newInputs);
  };

  const addInput = () => {
    if (inputs.length < 5) setInputs([...inputs, { url: '', validity: '', shortcode: '' }]);
  };

  const isShortcodeUnique = (code) => !links.some(link => link.shortUrl.endsWith(`/${code}`));

  const handleShorten = (e) => {
    e.preventDefault();
    setError('');
    let failed = false;
    const newLinks = [];

    inputs.forEach((input, idx) => {
      if (!input.url) return;
      if (!validateUrl(input.url)) {
        setError(`Invalid URL at entry ${idx + 1}`);
        failed = true;
        return;
      }

      let code = input.shortcode && /^[a-zA-Z0-9]{3,}$/.test(input.shortcode) && isShortcodeUnique(input.shortcode)
        ? input.shortcode
        : (() => {
          let c;
          do {
            c = randomCode();
          } while (!isShortcodeUnique(c));
          return c;
        })();

      let expiry = input.validity && !isNaN(input.validity) && Number(input.validity) > 0
        ? getExpiryDate(input.validity)
        : getExpiryDate(30);

      newLinks.push({
        longUrl: input.url,
        shortUrl: `/${code}`,
        created: new Date().toISOString(),
        expiry: expiry.toISOString(),
        clicks: [],
      });
    });

    if (!failed) {
      setLinks(prev => [...prev, ...newLinks]);
      setInputs([{ url: '', validity: '', shortcode: '' }]);
      setShowStats(true);
    }
  };

  const handleClick = (shortUrl) => {
    setLinks(prev =>
      prev.map(link =>
        link.shortUrl === shortUrl
          ? {
            ...link,
            clicks: [
              ...link.clicks,
              { timestamp: new Date().toISOString(), source: 'App', location: 'Unknown' },
            ],
          }
          : link
      )
    );
  };

  return (
    <div style={{ maxWidth: 600, margin: '30px auto', fontFamily: 'Arial' }}>
      <h1>URL Shortener</h1>
      <button onClick={() => setShowStats(!showStats)} style={{ marginBottom: 20 }}>
        {showStats ? 'Back to Shortener' : 'View Statistics'}
      </button>
      {!showStats && (
        <form onSubmit={handleShorten}>
          <h3>Enter up to 5 URLs:</h3>
          {inputs.map((input, i) => (
            <div key={i} style={{ marginBottom: 15 }}>
              <input
                type="text"
                placeholder="Full URL (must start with http/https)"
                value={input.url}
                onChange={e => updateInput(i, 'url', e.target.value)}
                required
                style={{ width: '60%', marginRight: 10 }}
              />
              <input
                type="number"
                placeholder="Validity (min, default 30)"
                min="1"
                value={input.validity}
                onChange={e => updateInput(i, 'validity', e.target.value)}
                style={{ width: '15%', marginRight: 10 }}
              />
              <input
                type="text"
                placeholder="Optional shortcode"
                maxLength={10}
                value={input.shortcode}
                onChange={e => updateInput(i, 'shortcode', e.target.value)}
                style={{ width: '20%' }}
              />
            </div>
          ))}
          {inputs.length < 5 && (
            <button type="button" onClick={addInput} style={{ marginBottom: 10 }}>
              Adding another URL
            </button>
          )}
          <br />
          <button type="submit">Shortened URLs</button>
          {error && <p style={{ color: 'red' }}>{error}</p>}
        </form>
      )}

      {showStats && (
        <>
          <h2>Statistics</h2>
          {links.length === 0 && <p>No shortened URLs yet.</p>}
          {links.map((link, i) => (
            <div key={i} style={{ border: '1px solid #ccc', marginBottom: 15, padding: 10 }}>
              <div>
                <b>Original URL:</b>{' '}
                <a href={link.longUrl} target="_blank" rel="noreferrer">
                  {link.longUrl}
                </a>
              </div>
              <div>
                <b>Short URL:</b>{' '}
                <a
                  href={link.shortUrl}
                  onClick={(e) => {
                    e.preventDefault();
                    handleClick(link.shortUrl);
                    window.open(link.shortUrl, '_blank');
                  }}
                >
                  {window.location.origin + link.shortUrl}
                </a>
              </div>
              <div><b>Created:</b> {new Date(link.created).toLocaleString()}</div>
              <div><b>Expiry:</b> {new Date(link.expiry).toLocaleString()}</div>
              <div><b>Total Clicks:</b> {link.clicks.length}</div>
              {link.clicks.length > 0 && (
                <table style={{ width: '100%', marginTop: 10, borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#eee' }}>
                      <th>Timestamp</th>
                      <th>Source</th>
                      <th>Location</th>
                    </tr>
                  </thead>
                  <tbody>
                    {link.clicks.map((click, idx) => (
                      <tr key={idx}>
                        <td>{new Date(click.timestamp).toLocaleString()}</td>
                        <td>{click.source}</td>
                        <td>{click.location}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}

function RedirectPage() {
  const { shortcode } = useParams();
  const navigate = useNavigate();
  const [foundUrl, setFoundUrl] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedLinks = JSON.parse(localStorage.getItem('shortenedLinks') || '[]');
    const matched = storedLinks.find(link => link.shortUrl === `/${shortcode}`);

    if (matched) {
      setFoundUrl(matched.longUrl);
      setTimeout(() => {
        window.location.href = matched.longUrl;
      }, 500);
    } else {
      setLoading(false);
    }
  }, [shortcode]);

  if (loading) return <h2>Redirecting...</h2>;

  return <h2>Shortened URL not found.</h2>;
}

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/:shortcode" element={<RedirectPage />} />
      </Routes>
    </Router>
  );
}

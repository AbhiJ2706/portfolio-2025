import React from 'react';
import Tooltip from '@mui/material/Tooltip';
import { Link } from 'react-router-dom';
import ResumeData from './resume.json';
import './Homepage.css';

export const homepagePhoto = '/IMG_8616.JPG';

const linkTooltipProps = {
  describeChild: true,
  placement: 'top',
  slotProps: { tooltip: { className: 'homepage-tooltip' } },
};

function Homepage() {
  return (
    <div 
      className="homepage-wrapper"
      style={{
        backgroundImage: `url(${homepagePhoto})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed',
      }}
    >
      <HomepageContent />
    </div>
  );
}

export function HomepageContent() {
  const { firstname, lastname } = ResumeData.info;

  return (
    <div className="homepage-container">
      <h1 className="homepage-name">
        {firstname} {lastname}
      </h1>

      <p className="homepage-title">
        Research &amp; Product @ David AI. CS + AI @ UWaterloo.
      </p>

      <p className="homepage-bio">
        I'm an engineer and aspiring researcher specializing in voice AI. Projects I've built have reached significant scale and visibility, such as{' '}
        <a className="homepage-link" href="https://research.withdavid.ai/blog/dais#leaderboard">DAIS-2</a>,
        {' '}a SOTA benchmark for Automatic Speech Recognition models cited by 5+ companies.
      </p>

      <div className="homepage-links">
        <Tooltip title="resume" {...linkTooltipProps}>
          <Link to="/portfolio" className="homepage-link">
            my 9-to-5 →
          </Link>
        </Tooltip>
        <Tooltip title="blog" {...linkTooltipProps}>
          <Link to="/blog" className="homepage-link">
            my 5-to-9 →
          </Link>
        </Tooltip>
        <Tooltip title="art portfolio" {...linkTooltipProps}>
          <a href="https://www.instagram.com/abhisgarage_/" className="homepage-link">
            after hours →
          </a>
        </Tooltip>
      </div>
    </div>
  );
}

export default Homepage;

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
        Product Engineer @ David AI. CS + AI @ UWaterloo.
      </p>

      <p className="homepage-bio">
        I build production-grade data platforms which empower users. Projects I've built from scratch have reached significant scale and visibility, including a performance analysis framework for Qualcomm and a campaign planning agent for Amazon.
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

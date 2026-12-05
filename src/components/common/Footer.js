import React from 'react';
import { Container, Row, Col } from 'react-bootstrap';
import { useLocation } from 'react-router-dom';

const Footer = () => {
  const location = useLocation();

  // Hide footer on vet card view pages
  const showOnlyOn = ['/'];
  const shouldHideFooter = !showOnlyOn.includes(location.pathname);

  if (shouldHideFooter) {
    return null; // Don't render footer on vet card pages
  }

  return (
    <footer
      id="contact"
      className="text-light py-5 mt-auto"
      style={{
        scrollMarginTop: '70px',
        zoom: '0.75',
        marginTop: 'auto',
        background: 'linear-gradient(180deg, #1f2328 0%, #16181b 100%)',
      }}
    >
      <Container>
        <Row className="gy-4">
          <Col md={5} className="text-start">
            <div className="d-flex align-items-center gap-2 mb-2">
              <div
                style={{
                  width: 36, height: 36, borderRadius: 10,
                  background: 'rgba(255,193,7,0.14)', color: '#ffc107',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '1rem', flexShrink: 0,
                }}
              >
                <i className="fas fa-paw" />
              </div>
              <h5 className="mb-0" style={{ fontWeight: 700 }}>PetUnity</h5>
            </div>
            <p className="text-light opacity-75 mb-0" style={{ fontSize: '0.92rem', lineHeight: 1.6, maxWidth: '360px' }}>
              An online platform for pet vaccination, deworming, sterilization and microchip records,
              built to support the Office of the City Veterinarian in serving pet owners across Muntinlupa City.
            </p>
          </Col>

          <Col md={3} className="text-center">
            <h6 className="mb-3" style={{ fontWeight: 700, color: '#ffc107', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Quick Links
            </h6>
            <ul className="list-unstyled d-flex flex-column align-items-center gap-2 mb-0">
              <li><a href="#" className="text-light text-decoration-none opacity-75" style={{ fontSize: '0.9rem' }}>About Us</a></li>
              <li><a href="#contact" className="text-light text-decoration-none opacity-75" style={{ fontSize: '0.9rem' }}>Contact</a></li>
              <li><a href="#" className="text-light text-decoration-none opacity-75" style={{ fontSize: '0.9rem' }}>Help</a></li>
            </ul>
          </Col>

          <Col md={4} className="text-end">
            <h6 className="mb-3" style={{ fontWeight: 700, color: '#ffc107', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Office of the City Veterinarian
            </h6>
            <ul className="list-unstyled d-flex flex-column align-items-end gap-2 mb-0">
              <li className="d-flex gap-2 align-items-start">
                <a href="tel:+6328862-3866" className="text-light text-decoration-none opacity-75" style={{ fontSize: '0.88rem' }}>
                  (02) 8862-3866 loc. 230
                </a>
                <i className="fas fa-phone-alt mt-1" style={{ color: '#ffc107', fontSize: '0.78rem' }} />
              </li>
              <li className="d-flex gap-2 align-items-start">
                <a
                  href="https://www.facebook.com/OCVMuntinlupa"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-light text-decoration-none opacity-75"
                  style={{ fontSize: '0.88rem' }}
                >
                  Office of the City Veterinarian Muntinlupa City
                </a>
                <i className="fab fa-facebook mt-1" style={{ color: '#ffc107', fontSize: '0.78rem' }} />
              </li>
              <li className="d-flex gap-2 align-items-start">
                <span className="opacity-75" style={{ fontSize: '0.88rem' }}>
                  4th Floor, Annex Bldg., Muntinlupa City Hall,<br />National Road, Putatan, Muntinlupa City
                </span>
                <i className="fas fa-map-marker-alt mt-1" style={{ color: '#ffc107', fontSize: '0.78rem' }} />
              </li>
              <li className="d-flex gap-2 align-items-start">
                <span className="opacity-75" style={{ fontSize: '0.88rem' }}>
                  Mon–Fri, 7:00 AM–4:00 PM
                </span>
                <i className="fas fa-clock mt-1" style={{ color: '#ffc107', fontSize: '0.78rem' }} />
              </li>
            </ul>
          </Col>
        </Row>

        <hr className="my-4" style={{ borderColor: 'rgba(255,255,255,0.1)' }} />

        <Row>
          <Col className="d-flex flex-column flex-sm-row align-items-center justify-content-between gap-2 text-center text-sm-start">
            <p className="mb-0 opacity-50" style={{ fontSize: '0.82rem' }}>
              © {new Date().getFullYear()} PetUnity · Built for Muntinlupa City pet owners
            </p>
            <p className="mb-0 opacity-50" style={{ fontSize: '0.82rem' }}>
              Not an official city government website
            </p>
          </Col>
        </Row>
      </Container>
    </footer>
  );
};

export default Footer;
import { render, screen } from '@testing-library/react';
import App from './App';

// The app opens on /login, which has its own logo link in addition to the
// header's, so more than one "ApolloCare" link is expected.
test('renders the ApolloCare header link on load', () => {
  render(<App />);
  expect(screen.getAllByRole('link', { name: /^Apollo\s?Care$/i }).length).toBeGreaterThan(0);
});
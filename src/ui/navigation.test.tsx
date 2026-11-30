import { screen } from '@testing-library/react-native';
import { act, cleanup, fireEvent, waitFor } from 'expo-router/testing-library';

import { money } from '../domain/money';
import { testServices } from '../testing/services';
import { openApp as open } from '../testing/ui';

let mockServices: ReturnType<typeof testServices>;

jest.mock('../composition/appContainer', () => ({
  getAppServices: () => mockServices,
}));

// The first router render transforms all route modules (cold: several seconds under parallel load).
jest.setTimeout(30000);

const trip = { name: 'T', startDate: '2026-11-01', endDate: '2026-11-10', reportingCurrency: 'ILS' };

describe('navigation shell', () => {
  beforeEach(() => {
    mockServices = testServices();
  });
  afterEach(() => cleanup());

  it('without a trip, the shell redirects to Trip Setup', async () => {
    const r = await open('/');
    await waitFor(() => expect(screen.getByTestId('screen-tripsetup')).toBeTruthy());
    expect(r.getPathname()).toBe('/trip-setup');
  });

  it('with a trip, tabs render Home and the + button opens Add Action', async () => {
    mockServices.tripService.createTrip(trip, [money(100, 'THB')]);
    const r = await open('/');
    await waitFor(() => expect(screen.getByTestId('screen-home')).toBeTruthy());
    // ADR-0017: only the ☰ button (with the current screen's name) and the "+" are on the bottom bar.
    expect(screen.getByTestId('menu-open')).toBeTruthy();
    expect(screen.queryByTestId('menu-panel')).toBeNull();
    await act(async () => fireEvent.press(screen.getByTestId('tab-add')));
    await waitFor(() => expect(r.getPathname()).toBe('/add'));
    expect(screen.getByTestId('screen-addaction')).toBeTruthy();
  });

  it('the ☰ menu lists every destination and navigates to each', async () => {
    mockServices.tripService.createTrip(trip, [money(100, 'THB')]);
    const r = await open('/');
    await waitFor(() => expect(screen.getByTestId('screen-home')).toBeTruthy());
    for (const [route, url, id] of [
      ['journal', '/journal', 'screen-journal'],
      ['documents', '/documents', 'screen-documents'],
      ['summary', '/summary', 'screen-summary'],
      ['settings', '/settings', 'screen-settings'],
      ['index', '/', 'screen-home'],
    ] as const) {
      await act(async () => fireEvent.press(screen.getByTestId('menu-open')));
      for (const m of ['index', 'journal', 'documents', 'summary', 'settings']) expect(screen.getByTestId(`menu-${m}`)).toBeTruthy();
      await act(async () => fireEvent.press(screen.getByTestId(`menu-${route}`)));
      await waitFor(() => expect(r.getPathname()).toBe(url));
      expect(screen.getByTestId(id)).toBeTruthy();
      expect(screen.queryByTestId('menu-panel')).toBeNull();
    }
  });

  it('the ☰ menu marks the current screen and closes without navigating', async () => {
    mockServices.tripService.createTrip(trip, []);
    const r = await open('/journal');
    await waitFor(() => expect(screen.getByTestId('screen-journal')).toBeTruthy());
    expect(screen.getByTestId('menu-open').props.accessibilityLabel).toContain('יומן');
    await act(async () => fireEvent.press(screen.getByTestId('menu-open')));
    expect(screen.getByTestId('menu-journal').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByTestId('menu-summary').props.accessibilityState).toEqual({ selected: false });
    await act(async () => fireEvent.press(screen.getByTestId('menu-close')));
    expect(screen.queryByTestId('menu-panel')).toBeNull();
    expect(r.getPathname()).toBe('/journal');
  });

  it.each([
    ['/journal', 'screen-journal'],
    ['/summary', 'screen-summary'],
    ['/settings', 'screen-settings'],
    ['/trip-setup', 'screen-tripsetup'],
    ['/action/1', 'screen-actiondetails'],
    ['/add', 'screen-addaction'],
  ])('route %s renders its screen', async (url, id) => {
    mockServices.tripService.createTrip(trip, []);
    await open(url);
    await waitFor(() => expect(screen.getByTestId(id)).toBeTruthy());
  });
});

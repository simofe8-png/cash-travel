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
    // ADR-0017: the bottom bar holds only the "+"; ☰ sits in the screen header (top right).
    expect(screen.getByTestId('menu-open')).toBeTruthy();
    expect(screen.getByTestId('bottom-bar')).not.toHaveTextContent(/בית|יומן|סיכום|הגדרות/);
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
    await act(async () => fireEvent.press(screen.getByTestId('menu-open')));
    expect(screen.getByTestId('menu-journal').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByTestId('menu-summary').props.accessibilityState).toEqual({ selected: false });
    await act(async () => fireEvent.press(screen.getByTestId('menu-close')));
    expect(screen.queryByTestId('menu-panel')).toBeNull();
    expect(r.getPathname()).toBe('/journal');
  });

  it('every tab screen has ☰; "החלפת טיול" in the menu switches the current trip', async () => {
    const first = mockServices.tripService.createTrip(trip, [money(100, 'THB')]);
    const other = mockServices.tripService.createTrip({ ...trip, name: 'Second' }, []);
    mockServices.tripService.selectTrip(first);
    const r = await open('/summary');
    await waitFor(() => expect(screen.getByTestId('screen-summary')).toBeTruthy());
    for (const route of ['journal', 'documents', 'settings', 'index'] as const) {
      await act(async () => fireEvent.press(screen.getByTestId('menu-open')));
      await act(async () => fireEvent.press(screen.getByTestId(`menu-${route}`)));
      await waitFor(() => expect(screen.getByTestId('menu-open')).toBeTruthy());
    }
    expect(r.getPathname()).toBe('/');
    expect(screen.queryByTestId('home-switch')).toBeNull();
    await act(async () => fireEvent.press(screen.getByTestId('menu-open')));
    await act(async () => fireEvent.press(screen.getByTestId('menu-switch-trip')));
    expect(screen.getByTestId('trip-switcher')).toBeTruthy();
    await act(async () => fireEvent.press(screen.getByTestId(`switch-trip-${other}`)));
    await waitFor(() => expect(mockServices.tripService.currentTrip()?.id).toBe(other));
    expect(screen.getByText('Second')).toBeTruthy();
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

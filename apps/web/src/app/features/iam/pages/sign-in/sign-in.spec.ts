import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { SignIn } from './sign-in';

const STORAGE_KEY = 'rinde.accessToken';
const SIGN_IN_URL = `${environment.apiBaseUrl}/api/v1/auth/sign-in`;
const TOKEN = [
  btoa('{"alg":"HS256"}'),
  btoa(
    `{"email":"admin@rinde.test","role":"ADMINISTRATOR","exp":${Math.floor(Date.now() / 1000) + 3600}}`,
  ),
  'firma-de-prueba',
].join('.');

/** Ventana simulada: jsdom no trae matchMedia, que usan las transiciones entre pasos. */

function stubMatchMedia(): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string): MediaQueryList =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList,
  });
}

describe('SignIn', () => {
  let fixture: ComponentFixture<SignIn>;
  let http: HttpTestingController;
  let router: Router;

  function createFixture(): void {
    fixture = TestBed.createComponent(SignIn);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    stubMatchMedia();
    await TestBed.configureTestingModule({
      imports: [SignIn],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  function field(id: 'email' | 'password'): HTMLInputElement {
    return fixture.nativeElement.querySelector(`#${id}`) as HTMLInputElement;
  }

  function submitButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
  }

  function type(id: 'email' | 'password', value: string): void {
    field(id).value = value;
    field(id).dispatchEvent(new Event('input'));
    field(id).dispatchEvent(new Event('blur'));
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  function submit(): void {
    submitButton().click();
    fixture.detectChanges();
  }

  function button(label: string): HTMLButtonElement {
    return Array.from(fixture.nativeElement.querySelectorAll('button')).find(
      (candidate) => (candidate as HTMLButtonElement).textContent?.trim() === label,
    ) as HTMLButtonElement;
  }

  function fillAndSubmit(email: string, password: string): void {
    type('email', email);
    type('password', password);
    submit();
  }

  it('shows email and password on the same screen, with the other ways to sign in', () => {
    createFixture();

    expect(fixture.nativeElement.querySelector('h1').textContent.trim()).toBe(
      'Inicia sesión en Rinde',
    );
    expect(field('email')).not.toBeNull();
    expect(field('password')).not.toBeNull();
    expect(text()).toContain('Continuar con Google');
    expect(text()).toContain('Recibir un enlace por correo');
    expect(fixture.nativeElement.querySelector('a[href="/register"]')).not.toBeNull();
  });

  it('warns that Google sign-in is not available yet', () => {
    createFixture();
    button('Continuar con Google').click();
    fixture.detectChanges();

    expect(text()).toContain('Esta forma de ingresar todavía no está disponible.');
    http.expectNone(SIGN_IN_URL);
  });

  it('shows and hides the password', () => {
    createFixture();
    const toggle = fixture.nativeElement.querySelector(
      '.access-password__toggle',
    ) as HTMLButtonElement;
    expect(field('password').type).toBe('password');

    toggle.click();
    fixture.detectChanges();
    expect(field('password').type).toBe('text');
    expect(toggle.getAttribute('aria-label')).toBe('Ocultar contraseña');
  });

  it('asks for both fields and shows the messages in Spanish', () => {
    createFixture();
    submit();

    expect(text()).toContain('Ingrese su correo electrónico.');
    expect(text()).toContain('Ingrese su contraseña.');
    http.expectNone(SIGN_IN_URL);
  });

  it('rejects an email with an invalid format', () => {
    createFixture();
    fillAndSubmit('ana.rojas', 'clave');

    expect(text()).toContain('Ingrese un correo electrónico válido.');
    http.expectNone(SIGN_IN_URL);
  });

  it('shows the backend detail when the credentials are wrong', () => {
    createFixture();
    fillAndSubmit('admin@rinde.test', 'incorrecta');

    http.expectOne(SIGN_IN_URL).flush(
      {
        status: 401,
        title: 'Unauthorized',
        detail: 'El correo o la contraseña son incorrectos.',
      },
      { status: 401, statusText: 'Unauthorized' },
    );
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('El correo o la contraseña son incorrectos.');
    expect(submitButton().disabled).toBe(false);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('shows the spinner while the request is pending and goes to the home page on success', async () => {
    createFixture();
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fillAndSubmit('admin@rinde.test', 'clave-de-prueba');

    expect(submitButton().disabled).toBe(true);
    expect(submitButton().getAttribute('aria-busy')).toBe('true');
    expect(submitButton().querySelector('.ui-button__spinner')).not.toBeNull();

    http
      .expectOne(SIGN_IN_URL)
      .flush({ accessToken: TOKEN, tokenType: 'Bearer', expiresInSeconds: 28800 });

    expect(sessionStorage.getItem(STORAGE_KEY)).toBe(TOKEN);
    // La pantalla de carga prepara el espacio antes de navegar.
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/home'));
  });

  it('waits until the person types before warning about the email', () => {
    createFixture();
    field('email').dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(text()).not.toContain('Ingrese su correo electrónico.');

    type('email', 'ana');
    fixture.detectChanges();
    expect(text()).toContain('Ingrese un correo electrónico válido.');
  });
});

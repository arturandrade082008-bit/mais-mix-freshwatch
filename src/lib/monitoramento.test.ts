import { describe, it, expect } from 'vitest';
import { informacoesDispositivo, acessoOwnerPermitido, sessaoOnline } from './monitoramento';
describe('monitoramento e autorização do proprietário',()=>{
 it('não admite administrador comum nem OWNER sem dois fatores',()=>{expect(acessoOwnerPermitido(false,'aal2')).toBe(false);expect(acessoOwnerPermitido(true,'aal1')).toBe(false);expect(acessoOwnerPermitido(true,'aal2')).toBe(true);});
 it('presença recente exige sessão não encerrada e não expirada',()=>{const agora=Date.parse('2026-12-15T14:00:00Z');expect(sessaoOnline('2026-12-15T13:59:00Z','2026-12-15T15:00:00Z',null,agora)).toBe(true);expect(sessaoOnline('2026-12-15T13:57:00Z','2026-12-15T15:00:00Z',null,agora)).toBe(false);expect(sessaoOnline('2026-12-15T13:59:00Z','2026-12-15T13:59:59Z',null,agora)).toBe(false);expect(sessaoOnline('2026-12-15T13:59:00Z','2026-12-15T15:00:00Z','2026-12-15T13:59:30Z',agora)).toBe(false);});
 it('identifica Android e iPhone sem guardar o agente completo',()=>{expect(informacoesDispositivo('Mozilla Android Chrome/120 Mobile Safari')).toEqual({sistema:'Android',navegador:'Chrome',dispositivo:'Celular / tablet'});expect(informacoesDispositivo('iPhone Safari/604')).toMatchObject({sistema:'iOS',navegador:'Safari'});});
});

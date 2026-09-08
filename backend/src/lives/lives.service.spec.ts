import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { LivesService } from './lives.service.js';
import { EstadoLive } from './enums/estado-live.enum.js';
import { PlataformaLive } from './enums/plataforma-live.enum.js';
import type { Live } from './entities/live.entity.js';

function live(overrides: Partial<Live> = {}): Live {
  return {
    id: 'live-1',
    fecha: new Date('2026-01-01T18:00:00Z'),
    plataforma: PlataformaLive.TIKTOK,
    estado: EstadoLive.PLANEADO,
    iniciadoEn: null,
    finalizadoEn: null,
    ...overrides,
  } as Live;
}

describe('LivesService', () => {
  let livesRepo: { findOne: ReturnType<typeof vi.fn>; save: ReturnType<typeof vi.fn> };
  let service: LivesService;

  beforeEach(() => {
    livesRepo = {
      findOne: vi.fn(),
      save: vi.fn(async (l: Live) => l),
    };
    // productosRepo y pedidosService no se usan en iniciar/finalizar/obtenerActivo.
    service = new LivesService(livesRepo as never, {} as never, {} as never);
  });

  describe('obtenerActivo', () => {
    it('devuelve el live en_vivo si hay uno', async () => {
      const activo = live({ estado: EstadoLive.EN_VIVO });
      livesRepo.findOne.mockResolvedValue(activo);

      const resultado = await service.obtenerActivo();

      expect(resultado).toBe(activo);
      expect(livesRepo.findOne).toHaveBeenCalledWith({ where: { estado: EstadoLive.EN_VIVO } });
    });

    it('devuelve null si ninguno esta en_vivo', async () => {
      livesRepo.findOne.mockResolvedValue(null);
      expect(await service.obtenerActivo()).toBeNull();
    });
  });

  describe('iniciar', () => {
    it('pasa de planeado a en_vivo y guarda iniciadoEn', async () => {
      const l = live();
      livesRepo.findOne
        .mockResolvedValueOnce(l) // obtenerEntidad
        .mockResolvedValueOnce(null); // obtenerActivo: no hay otro en curso

      const resultado = await service.iniciar('live-1');

      expect(resultado.estado).toBe(EstadoLive.EN_VIVO);
      expect(resultado.iniciadoEn).toBeInstanceOf(Date);
    });

    it('rechaza si el live ya esta en_vivo o finalizado', async () => {
      livesRepo.findOne.mockResolvedValueOnce(live({ estado: EstadoLive.EN_VIVO }));
      await expect(service.iniciar('live-1')).rejects.toThrow(BadRequestException);
    });

    it('rechaza si ya hay otro live en curso', async () => {
      const l = live();
      const otro = live({ id: 'live-2', estado: EstadoLive.EN_VIVO });
      livesRepo.findOne.mockResolvedValueOnce(l).mockResolvedValueOnce(otro);

      await expect(service.iniciar('live-1')).rejects.toThrow(BadRequestException);
      expect(livesRepo.save).not.toHaveBeenCalled();
    });

    it('lanza NotFoundException si el live no existe', async () => {
      livesRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.iniciar('no-existe')).rejects.toThrow(NotFoundException);
    });
  });

  describe('finalizar', () => {
    it('pasa de en_vivo a finalizado y guarda finalizadoEn', async () => {
      const l = live({ estado: EstadoLive.EN_VIVO });
      livesRepo.findOne.mockResolvedValueOnce(l);

      const resultado = await service.finalizar('live-1');

      expect(resultado.estado).toBe(EstadoLive.FINALIZADO);
      expect(resultado.finalizadoEn).toBeInstanceOf(Date);
    });

    it('rechaza si el live no esta en curso', async () => {
      livesRepo.findOne.mockResolvedValueOnce(live({ estado: EstadoLive.PLANEADO }));
      await expect(service.finalizar('live-1')).rejects.toThrow(BadRequestException);
    });
  });
});

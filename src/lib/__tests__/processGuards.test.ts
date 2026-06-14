import { handleFatal } from '../processGuards';
import * as shutdown from '../shutdown';

jest.mock('../logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import logger from '../logger';

describe('processGuards.handleFatal (GR-7.1)', () => {

  afterEach(() => {
    jest.restoreAllMocks();
    (logger.error as jest.Mock).mockClear();
    (logger.warn as jest.Mock).mockClear();
    shutdown._resetShutdownState();
  });

  it('logs and exits non-zero on a fatal error', () => {
    jest.spyOn(shutdown, 'isShuttingDown').mockReturnValue(false);
    const exit = jest.fn();

    handleFatal('uncaught_exception', new Error('boom'), exit);

    expect(logger.error).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'uncaught_exception' }),
      expect.any(String),
    );
    expect(exit).toHaveBeenCalledWith(1);
  });

  it('does not force-exit during a graceful shutdown', () => {
    jest.spyOn(shutdown, 'isShuttingDown').mockReturnValue(true);
    const exit = jest.fn();

    handleFatal('unhandled_rejection', new Error('late'), exit);

    expect(exit).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalled();
  });
});

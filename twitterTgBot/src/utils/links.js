const CHAIN_CONFIG = {
  ethereum: {
    dexscreener: (a) => `https://dexscreener.com/ethereum/${a}`,
    gmgn:        (a) => `https://gmgn.ai/eth/token/${a}`,
    explorer:    (a) => `https://etherscan.io/token/${a}`,
    dex:         (a) => `https://app.uniswap.org/swap?outputCurrency=${a}`,
    label: 'Ethereum',
    explorerName: 'Etherscan',
    dexName: 'Uniswap',
  },
  base: {
    dexscreener: (a) => `https://dexscreener.com/base/${a}`,
    gmgn:        (a) => `https://gmgn.ai/base/token/${a}`,
    explorer:    (a) => `https://basescan.org/token/${a}`,
    dex:         (a) => `https://app.uniswap.org/swap?outputCurrency=${a}&chain=base`,
    label: 'Base',
    explorerName: 'BaseScan',
    dexName: 'Uniswap',
  },
  solana: {
    dexscreener: (a) => `https://dexscreener.com/solana/${a}`,
    gmgn:        (a) => `https://gmgn.ai/sol/token/${a}`,
    explorer:    (a) => `https://solscan.io/token/${a}`,
    dex:         (a) => `https://jup.ag/swap/SOL-${a}`,
    label: 'Solana',
    explorerName: 'Solscan',
    dexName: 'Jupiter',
  },
  bsc: {
    dexscreener: (a) => `https://dexscreener.com/bsc/${a}`,
    gmgn:        (a) => `https://gmgn.ai/bsc/token/${a}`,
    explorer:    (a) => `https://bscscan.com/token/${a}`,
    dex:         (a) => `https://pancakeswap.finance/swap?outputCurrency=${a}`,
    label: 'BSC',
    explorerName: 'BscScan',
    dexName: 'PancakeSwap',
  },
};

function getChainLinks(chain, address) {
  const c = CHAIN_CONFIG[chain?.toLowerCase()];
  if (!c) return null;
  return {
    dexscreener: c.dexscreener(address),
    gmgn: c.gmgn(address),
    explorer: c.explorer(address),
    dex: c.dex(address),
    label: c.label,
    explorerName: c.explorerName,
    dexName: c.dexName,
  };
}

module.exports = { getChainLinks, CHAIN_CONFIG };

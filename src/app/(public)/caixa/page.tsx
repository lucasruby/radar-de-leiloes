// Página dedicada aos imóveis da Caixa com filtros por estado e faixa de preço

import { Metadata } from 'next';
import { CaixaPropertiesClient } from './caixa-client';
import { Suspense } from 'react';

export const metadata: Metadata = {
  title: 'Imóveis Caixa | Radar de Leilões',
  description: 'Busque imóveis em leilão da Caixa Econômica Federal com filtros por estado e faixa de preço.',
};

export default function CaixaPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Carregando...</div>}>
      <CaixaPropertiesClient />
    </Suspense>
  );
}
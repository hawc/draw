import { defineNuxtConfig } from 'nuxt/config';

export default defineNuxtConfig({
  // Global page headers: https://go.nuxtjs.dev/config-head
  head: {
    title: 'draw',
    htmlAttrs: {
      lang: 'en',
    },
    meta: [
      { charset: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { hid: 'description', name: 'description', content: '' },
      { name: 'format-detection', content: 'telephone=no' },
    ],
    link: [{ rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }],
  },

  ssr: false,

  css: ['~/public/fonts/inter/inter.css', '~/public/style.css'],

  plugins: [{ src: '~/plugins/default.ts' }],

  serverMiddleware: {
    '/peer': '~/server/peerServer',
  },

  components: true,

  modules: ['@pinia/nuxt'],

  build: {
    optimization: {
      minimize: false, // disable all minimizers for build time reduction on digital ocean
    },
  },

  compilerOptions: {
    baseUrl: '.',
    paths: {
      '#app': ['.nuxt/types/app'], // Nuxt internals
      '@/*': ['src/*'],
      '~/*': ['src/*'],
    },
    types: ['node', 'vue'],
  },
  include: ['src/**/*.ts', 'src/**/*.vue', '.nuxt/**/*.ts'],
});

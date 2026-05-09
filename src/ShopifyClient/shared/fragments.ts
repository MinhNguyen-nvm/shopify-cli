import { gql } from "graphql-request";

export const productImagesFragment = gql`
  src
  height
  width
`;

export const productVariantsFragment = gql`
  id
  title
  price
  sku
  image {
    ${productImagesFragment}
  }
  availableForSale
  inventoryPolicy
  selectedOptions {
    name
    value
  }
`;

export const productIdFragment = gql`
  id
  handle
  title
`;

export const productFragment = gql`
  id
  handle
  title
  description
  publishedAt
  updatedAt
  seo { title description }
  options {
    id
    name
    values
  }
  images(first: 20) {
    edges {
      node {
        ${productImagesFragment}
      }
    }
  }
  variants(first: 250) {
    edges {
      node {
        ${productVariantsFragment}
      }
    }
  }
  metafields(first: 100) {
    edges {
      node {
        id
        namespace
        key
        value
        type
      }
    }
  }
`;

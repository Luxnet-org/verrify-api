import { ApiProperty, PickType } from '@nestjs/swagger';
import { PropertyDto } from '../dto/property.dto';

export class PortfolioInvitationResponseDto extends PickType(PropertyDto, [
  'name',
  'description',
  'propertyVerificationStatus',
  'area',
  'polygon',
  'address',
  'city',
  'state',
  'propertyType',
] as const) {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  pin: string;

  @ApiProperty({ description: 'Availability displayed for the sub-property' })
  isAvailable: boolean;
}
